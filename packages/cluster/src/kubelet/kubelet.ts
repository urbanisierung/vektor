/** The kubelets of all nodes: a worker per pod, one step per second. */
import { ApiError } from "../api";
import type { App, Cluster, Manifest, Message, Output, Ref, Reply } from "../api";
import { generic } from "../apps/generic";
import { USUAL } from "../apps/programs";
import { isToolbox, toolbox } from "../apps/toolbox";
import type { Recorder } from "../control/events";
import { podAddress } from "../network/addresses";
import type { Resolved } from "../network/network";
import { badRequest } from "../server/errors";
import { type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import type { Slot, Surroundings } from "./container";
import { attach, type Medium } from "./disk";
import { type Mode, modeOf, posting, powerOff, report } from "./health";
import { Host } from "./host";
import { type Image, Images } from "./images";
import type { Log } from "./logs";
import { register, RENEW, renew } from "./node";
import { EVERY, Pressure } from "./pressure";
import { pull } from "./pull";
import { Worker } from "./pod";
import type { Target } from "./probe";
import type { Process } from "./process";
import { Disks, type Volume } from "./volumes";

type Api = Pick<Cluster, "get" | "list" | "apply" | "patch" | "delete">;

export interface Outside {
  dial(from: Ref, host: string, port: number, message: Message): Reply;
  resolve(from: Manifest, host: string): Resolved;
  /** The API as this service account. */
  account(namespace: string, name: string): Api;
}

/** What the images and the system take of a node's disk. */
const SYSTEM = 18 * 2 ** 30;

const base = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

const fail = (stderr: string, code = 1): Output => ({
  code,
  stdout: "",
  stderr: `${stderr}\n`,
});

export class Kubelet {
  readonly images: Images;
  private readonly store: Store;
  private readonly events: Recorder;
  private readonly apps: Map<string, App>;
  private readonly outside: Outside;
  private readonly disks: Disks;
  private readonly workers = new Map<string, Worker>();
  private readonly byAddress = new Map<string, Worker>();
  /** Per node: its number, how many addresses it gave away, its images. */
  private readonly nodes = new Map<
    string,
    {
      index: number;
      used: number;
      cached: Set<string>;
      mode: Mode;
      posting: boolean;
      off: boolean;
      /** The kubelet has something to report. */
      changed: boolean;
    }
  >();

  private readonly pressure: Pressure;
  private readonly hosts = new Map<string, Host>();

  constructor(store: Store, events: Recorder, apps: readonly App[], outside: Outside) {
    this.store = store;
    this.events = events;
    this.outside = outside;
    this.apps = new Map(apps.map((a) => [a.image, a]));
    this.images = new Images(apps);
    this.disks = new Disks(store, (node) => this.fileSystem(node));
    this.pressure = new Pressure(
      store,
      events,
      () => this.workers.values(),
      (node) => this.fileSystem(node).used!(),
    );
    store.listen(({ type, kind, object }) => {
      if (kind.singular === "pod") this.seePod(type, object);
      else if (kind.singular === "node") this.seeNode(type, object);
      else if (kind.singular === "configmap" || kind.singular === "secret") {
        const what = kind.singular === "secret" ? "secret" : "configMap";
        for (const w of this.workers.values())
          if (
            w.pod.metadata.namespace === object.metadata.namespace &&
            w.uses(what, object.metadata.name)
          )
            w.refreshSoon();
      }
    });
  }

  /** The disk of a node, which all containers and emptyDirs on it share. */
  private fileSystem(node: string): Medium {
    const size = (): number =>
      quantity(this.store.get("node", "", node)?.["status"]?.capacity?.["ephemeral-storage"]) ||
      100 * 2 ** 30;
    const used = (): number => {
      let sum = SYSTEM;
      for (const w of this.workers.values())
        if (w.pod["spec"].nodeName === node) sum += w.ephemeral();
      return sum;
    };
    return { size, used };
  }

  /** The machine; it outlives the Node object. */
  host(name: string): Host {
    let host = this.hosts.get(name);
    if (!host)
      this.hosts.set(name, (host = new Host(name, this.store, () => this.workers.values())));
    return host;
  }

  private seeNode(type: string, node: Manifest): void {
    const { name } = node.metadata;
    if (type === "DELETED") {
      this.nodes.delete(name);
      return;
    }
    const known = this.nodes.get(name) ?? {
      index: this.nodes.size,
      used: 0,
      cached: new Set(),
      mode: "fine" as Mode,
      posting: true,
      off: false,
      changed: false,
    };
    this.nodes.set(name, known);
    register(this.store, node, known.index);
    const before = { ...known };
    Object.assign(known, { mode: modeOf(node), posting: posting(node), off: powerOff(node) });
    if (before.mode !== known.mode || before.posting !== known.posting) known.changed = true;
    for (const w of this.workers.values()) {
      if (w.pod["spec"].nodeName !== name) continue;
      // Others have called the pods unready in the meantime.
      if (known.mode === "fine" && before.mode !== "fine") w.dirty = true;
      if (before.off && !known.off) w.reboot();
    }
  }

  private seePod(type: string, pod: Manifest): void {
    const uid = uidOf(pod);
    const worker = this.workers.get(uid);
    if (type === "DELETED") {
      worker?.close();
      this.workers.delete(uid);
      if (worker) this.byAddress.delete(worker.ip);
      return;
    }
    if (worker) worker.see(pod);
    else {
      const node = this.nodes.get(pod["spec"].nodeName);
      if (!node) return;
      const made = new Worker(pod, podAddress(node.index, node.used++), this.disks, (w, volumes) =>
        this.around(w, volumes, node.cached),
      );
      this.workers.set(uid, made);
      this.byAddress.set(made.ip, made);
    }
  }

  private around(worker: Worker, volumes: Map<string, Volume>, cached: Set<string>): Surroundings {
    const { store, events, images, outside } = this;
    const registry = {
      store,
      images,
      dial: (pod: Manifest, message: Message): Reply => {
        const server = this.of(pod);
        return server ? this.serve(server, 5000, message) : { error: "refused" };
      },
    };
    const { namespace, name } = worker.pod.metadata;
    const node = worker.pod["spec"].nodeName;
    return {
      store,
      events,
      pull: (image) => pull(registry, worker.pod, node, image),
      cached,
      node,
      volumes,
      world: {
        now: () => store.now,
        pod: () => worker.pod,
        dial: (host, port, message) =>
          outside.dial(`${namespace}/pod/${name}`, host, port, message),
        resolve: (host) => outside.resolve(worker.pod, host),
        api: outside.account(namespace!, worker.pod["spec"].serviceAccountName),
        root: () => attach({}, this.fileSystem(node)),
        catalog: () => images.catalog(),
      },
      target: (slot) => this.target(worker, slot),
      hostFiles: (path) => this.hostFiles(node, path),
      appOf: (image, command) => this.appOf(image, command),
      finds: (process, program) => this.finds(process, program),
      run: (process, argv, stdin) => this.run(process, argv, stdin),
    };
  }

  private hostFiles(node: string, path: string): Record<string, string> | undefined {
    const host = this.host(node);
    const start = path.replace(/\/$/, "");
    const files = host.files(path);
    if (files.length === 0) return undefined;
    return Object.fromEntries(files.map((f) => [f.slice(start.length + 1), host.file(f)!]));
  }

  private appOf(image: Image, command: readonly string[] | undefined): App {
    const app = this.apps.get(image.name) ?? (isToolbox(image) ? toolbox(image.name) : generic);
    if (!command || runs(app, base(command[0]!))) return app;
    // The image's own program does not run, but the others in it are there.
    return { ...toolbox(image.name), ...(app.programs && { programs: app.programs }) };
  }

  private target(worker: Worker, slot: Slot): Target {
    return {
      ip: worker.ip,
      dial: (port, message) => this.serve(worker, port, message),
      exec: (argv) => {
        const { code, stdout, stderr } = this.run(slot.process!, argv, "");
        return { code, text: stdout + stderr };
      },
      port: (port) =>
        typeof port === "number"
          ? port
          : (slot.spec.ports?.find((p: Json) => p.name === port)?.containerPort ?? Number(port)),
    };
  }

  step(): void {
    for (const [name, node] of this.nodes) {
      const due = this.store.now % RENEW === 1 && node.posting && node.mode !== "dead";
      if (due) renew(this.store, name);
      if (!node.changed) continue;
      node.changed = false;
      report(this.store, this.events, name);
    }
    // Pods come and go while they work.
    for (const worker of this.workers.values()) {
      const mode = this.modeOf(worker.pod);
      if (mode === "fine") worker.step();
      else if (mode === "unmanaged") worker.coast();
    }
    if (this.store.now % EVERY === 0)
      this.pressure.check(
        [...this.nodes].filter(([, n]) => n.mode === "fine").map(([name]) => name),
      );
  }

  private modeOf(pod: Manifest): Mode | undefined {
    return this.nodes.get(pod["spec"].nodeName)?.mode;
  }

  /** Why the API server does not get through to the kubelet of this pod. */
  private unreachable(pod: Manifest): string | undefined {
    const node = this.nodes.get(pod["spec"].nodeName);
    if (!node || (node.mode !== "dead" && node.posting)) return undefined;
    const why = node.mode === "dead" ? "no route to host" : "connection refused";
    return `dial tcp ${pod["status"]?.hostIP}:10250: connect: ${why}`;
  }

  /** The pod with this address, running or not. */
  at(ip: string): Worker | undefined {
    return this.byAddress.get(ip);
  }
  of(pod: Manifest): Worker | undefined {
    return this.workers.get(uidOf(pod));
  }

  /** A connection that has arrived at the pod. */
  serve(worker: Worker, port: number, message: Message): Reply {
    if (this.modeOf(worker.pod) === "dead") return { error: "timeout" };
    for (const { process } of worker.slots) {
      if (!process || process.exitCode !== undefined) continue;
      const reply = process.app.serve?.(process, port, message);
      if (!reply) continue;
      const pem =
        message.protocol === "https" ? process.app.certificate?.(process, port) : undefined;
      return pem === undefined || reply.error !== undefined
        ? reply
        : { ...reply, headers: { ...reply.headers, "x-tls-certificate": pem } };
    }
    return { error: "refused" };
  }

  private slotOf(pod: Manifest, container: string | undefined): Slot | undefined {
    const slots = this.of(pod)?.slots;
    return container ? slots?.find((s) => s.spec.name === container) : slots?.find((s) => !s.init);
  }

  /** Throws what `kubectl logs` prints when there is no log. */
  logOf(pod: Manifest, container: string | undefined, previous: boolean): Log {
    const { name } = pod.metadata;
    const all: Json[] = [
      ...pod["spec"].containers,
      ...(pod["spec"].initContainers ?? []),
      ...(pod["spec"].ephemeralContainers ?? []),
    ];
    if (!container && pod["spec"].containers.length > 1)
      throw badRequest(
        `a container name must be specified for pod ${name}, choose one of: [${all.map((c) => c.name).join(" ")}]`,
      );
    const wanted = container ?? all[0].name;
    if (!all.some((c) => c.name === wanted))
      throw badRequest(`container ${wanted} is not valid for pod ${name}`);
    const gone = this.unreachable(pod);
    if (gone)
      throw new ApiError(
        500,
        "InternalError",
        `Get "https://${pod["status"]?.hostIP}:10250/containerLogs/${pod.metadata.namespace}/${name}/${wanted}": ${gone}`,
      );
    const slot = this.slotOf(pod, wanted);
    const log = slot?.log(previous);
    if (log) return log;
    if (previous)
      throw badRequest(`previous terminated container "${wanted}" in pod "${name}" not found`);
    const reason = slot?.state.waiting?.reason;
    if (!reason) throw badRequest(`pod ${name} does not have a host assigned`);
    const pulling = /ImagePull/.test(reason);
    throw badRequest(
      `container "${wanted}" in pod "${name}" is waiting to start: ${pulling ? "trying and failing to pull image" : reason}`,
    );
  }

  /** The first process of a container, undefined when it does not run. */
  mainOf(pod: Manifest, container: string): string[] | undefined {
    const slot = this.slotOf(pod, container);
    return slot?.process ? slot.argv : undefined;
  }

  end(pod: Manifest, container: string, code: number): void {
    this.slotOf(pod, container)?.quit(code);
  }

  exec(
    pod: Manifest,
    container: string | undefined,
    argv: readonly string[],
    stdin: string,
  ): Output {
    const slot = this.slotOf(pod, container);
    if (container && !slot && this.of(pod))
      return fail(
        `Error from server (BadRequest): container ${container} is not valid for pod ${pod.metadata.name}`,
      );
    const gone = this.unreachable(pod);
    if (gone && slot) return fail(`Error from server: error dialing backend: ${gone}`);
    if (/Succeeded|Failed/.test(pod["status"]?.phase))
      return fail(
        `error: cannot exec into a container in a completed pod; current phase is ${pod["status"].phase}`,
      );
    if (!slot?.process)
      return fail(
        `error: Internal error occurred: unable to upgrade connection: container not found ("${slot?.spec.name ?? container ?? pod["spec"].containers[0].name}")`,
      );
    return this.run(slot.process, argv, stdin);
  }

  private finds(process: Process, program: string): boolean {
    const name = base(program);
    const usual = !process.app.bare && name in USUAL;
    return usual || Boolean(process.app.programs?.[name]) || runs(process.app, name);
  }

  private run(process: Process, argv: readonly string[], stdin: string): Output {
    const [program = "", ...args] = argv;
    const name = base(program);
    const shared = name === "ps" && this.targetOf(process);
    if (shared) return this.run(shared, argv, stdin);
    const own = process.app.programs?.[name];
    if (own) return own(process, args, stdin);
    const usual = process.app.bare ? undefined : USUAL[name];
    if (usual) return usual(process, args, stdin);
    const why = program.includes("/")
      ? `stat ${program}: no such file or directory`
      : "executable file not found in $PATH";
    return {
      code: 126,
      stdout: "",
      stderr: `OCI runtime exec failed: exec failed: unable to start container process: exec: "${program}": ${why}: unknown\n`,
    };
  }

  /** Of `kubectl debug --target`: the two share their processes. */
  private targetOf(process: Process): Process | undefined {
    const worker = this.of(process.pod);
    const mine = worker?.slots.find((s) => s.process === process);
    const wanted = mine?.ephemeral && mine.spec.targetContainerName;
    return wanted ? worker!.slots.find((s) => s.spec.name === wanted)?.process : undefined;
  }

  usage(pod: Manifest): { name: string; cpu: number; memory: number }[] {
    return (this.of(pod)?.running ?? []).map((s) => ({ name: s.spec.name, ...s.process!.usage }));
  }
}

/** Whether `command` names the image's own program, so that the app goes on working. */
export function runs(app: App, name: string): boolean {
  const own = base(app.image);
  return (
    name.startsWith(own) ||
    own.startsWith(name) ||
    /^(java|node|python3?|tini|docker-entrypoint\.sh)$/.test(name)
  );
}
