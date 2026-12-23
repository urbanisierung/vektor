/** The kubelets of all nodes: a worker per pod, one step per second. */
import { ApiError } from "../api";
import type { App, Cluster, Manifest, Message, Output, Ref, Reply } from "../api";
import { generic } from "../apps/generic";
import { USUAL } from "../apps/programs";
import { isToolbox, toolbox } from "../apps/toolbox";
import type { Recorder } from "../control/events";
import { isMirror, MIRROR, StaticPods } from "../controlplane/static";
import { nodeAddress, podAddress } from "../network/addresses";
import type { Resolved } from "../network/network";
import { badRequest } from "../server/errors";
import { type Change, keyOf, type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import type { Slot, Surroundings } from "./container";
import { attach, type Medium } from "./disk";
import { type Mode, modeOf, posting, powerOff, report } from "./health";
import { Host } from "./host";
import { type Image, Images } from "./images";
import { Journal } from "./journal";
import type { Log } from "./logs";
import { beat, BEAT, join, register, RENEW, renew } from "./node";
import { type Telemetry, telemetry } from "./observe";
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
  /** Why the API server does not take what a kubelet writes; undefined while it does. */
  trouble(): string | undefined;
  /** What is on the disk of a machine that has just been set up. */
  furnish(host: Host, address: string, node: Manifest): void;
}

/** A machine with a kubelet. It stays when somebody deletes its Node. */
interface Machine {
  index: number;
  /** How many addresses it gave away. */
  used: number;
  /** Its images. */
  cached: Set<string>;
  mode: Mode;
  posting: boolean;
  off: boolean;
  /** The kubelet has something to report. */
  changed: boolean;
  /** There is a Node object. */
  known: boolean;
  /** When its kubelet registers it again, after the cluster has lost its data. */
  joins?: number | undefined;
  /** Whether the kubelet and containerd ran a second ago. */
  ran: boolean;
  contained: boolean;
  statics: StaticPods;
  journal: Journal;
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
  private readonly nodes = new Map<string, Machine>();

  private readonly pressure: Pressure;
  private readonly telemetry: Telemetry;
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
    this.telemetry = telemetry({
      store,
      workers: () => this.workers.values(),
      worker: (pod) => this.of(pod),
      usage: (pod) => this.usage(pod),
      nodeDisk: (node) => {
        const { size, used } = this.fileSystem(node);
        return { size: size(), used: used!() };
      },
      dial: (from, host, port, message) => outside.dial(from, host, port, message),
    });
    store.listen((change) => {
      const { kind, object } = change;
      if (kind.singular === "pod") this.seePod(change);
      else if (kind.singular === "node") this.seeNode(change);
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

  /** Whether there is, or was, such a machine. */
  knows(node: string): boolean {
    return this.nodes.has(node);
  }
  /** The machine; it outlives the Node object. */
  host(name: string): Host {
    let host = this.hosts.get(name);
    if (!host)
      this.hosts.set(name, (host = new Host(name, this.store, () => this.workers.values())));
    return host;
  }

  private online = (): boolean => this.outside.trouble() === undefined;

  private machine(node: Manifest): Machine {
    const { name } = node.metadata;
    const { store, events, outside } = this;
    const host = this.host(name);
    const journal = new Journal(
      host,
      () => store.now,
      events,
      () => outside.trouble(),
    );
    const made: Machine = {
      index: this.nodes.size,
      used: 0,
      cached: new Set(),
      mode: "fine",
      posting: true,
      off: false,
      changed: false,
      known: true,
      ran: true,
      contained: true,
      journal,
      statics: new StaticPods(host, {
        store,
        journal,
        online: () => made.known && this.online(),
        start: (pod) => this.employ(pod, made, nodeAddress(made.index)),
      }),
    };
    outside.furnish(host, nodeAddress(made.index), node);
    for (const unit of ["containerd", "kubelet"] as const) journal.unit(unit, true);
    return made;
  }

  private seeNode({ type, object: node, lost }: Change): void {
    const { name } = node.metadata;
    const old = this.nodes.get(name);
    if (type === "DELETED") {
      if (!old) return;
      old.known = false;
      if (lost) old.joins = this.store.now + 2 + old.index;
      return;
    }
    const known = old ?? this.machine(node);
    known.known = true;
    known.joins = undefined;
    this.nodes.set(name, known);
    const host = this.host(name);
    host.follow(node.metadata.annotations);
    host.capacity = node["status"]?.capacity ?? host.capacity;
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

  private employ(pod: Manifest, machine: Machine, ip: string): Worker {
    const made = new Worker(pod, ip, this.disks, (w, volumes) => this.around(w, volumes, machine));
    this.workers.set(uidOf(pod), made);
    return made;
  }

  private seePod({ type, object: pod }: Change): void {
    const node = this.nodes.get(pod["spec"].nodeName);
    if (isMirror(pod)) {
      if (type === "ADDED") node?.statics.mirrors.add(keyOf(pod));
      return;
    }
    const uid = uidOf(pod);
    const worker = this.workers.get(uid);
    if (type === "DELETED") {
      if (!worker) return;
      worker.close();
      this.workers.delete(uid);
      this.byAddress.delete(worker.ip);
      node?.journal.loop("REMOVE", "api", pod);
      return;
    }
    if (worker) {
      if (pod.metadata["deletionTimestamp"] && !worker.pod.metadata["deletionTimestamp"])
        node?.journal.loop("DELETE", "api", pod);
      worker.see(pod);
    } else if (node?.known) {
      node.journal.loop("ADD", "api", pod);
      const made = this.employ(pod, node, podAddress(node.index, node.used++));
      this.byAddress.set(made.ip, made);
    }
  }

  private around(worker: Worker, volumes: Map<string, Volume>, machine: Machine): Surroundings {
    const { store, images, outside } = this;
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
      events: machine.journal,
      pull: (image) => pull(registry, worker.pod, node, image),
      cached: machine.cached,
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
        observe: () => this.telemetry,
      },
      target: (slot) => this.target(worker, slot),
      host: this.host(node),
      online: this.online,
      report: (pod, status) => (worker.fixed ? { ...pod, status } : store.status(pod, status)),
      gone: (pod) => {
        if (!worker.fixed) {
          store.remove(pod);
          return;
        }
        this.workers.delete(uidOf(pod));
        machine.statics.gone(uidOf(pod));
      },
      appOf: (image, command) => this.appOf(image, command),
      finds: (process, program) => this.finds(process, program),
      run: (process, argv, stdin) => this.run(process, argv, stdin),
    };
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

  /** Everything is up already when the game begins. */
  warm(): void {
    for (const machine of this.nodes.values()) {
      machine.statics.boot();
      machine.statics.step();
      for (const worker of this.workers.values())
        if (worker.fixed) {
          for (const c of worker.pod["spec"].containers) machine.cached.add(c.image);
          worker.step();
          for (const slot of worker.slots) slot.warm();
          worker.step();
        }
      if (machine.known) machine.statics.step();
    }
  }

  step(): void {
    const { now } = this.store;
    const online = this.online();
    for (const [name, node] of this.nodes) {
      this.units(name, node);
      if (node.mode === "dead") continue;
      if (!online) {
        if (node.posting && now % RENEW === node.index % RENEW) node.journal.offline();
        continue;
      }
      if (node.joins !== undefined && now >= node.joins && node.posting) {
        node.joins = undefined;
        node.journal.register();
        this.store.create(join(this.host(name)));
      }
      if (!node.known) continue;
      if (now % RENEW === 1 && node.posting) renew(this.store, name);
      if (now % BEAT === 1 + node.index * 7 && node.posting) beat(this.store, name);
      if (!node.changed) continue;
      node.changed = false;
      report(this.store, this.events, name);
    }
    // Pods come and go while they work.
    for (const worker of this.workers.values()) {
      const node = this.nodes.get(worker.pod["spec"].nodeName);
      if (!node || (!node.known && !worker.fixed)) continue;
      if (node.mode === "fine") worker.step();
      else if (node.mode === "unmanaged") worker.coast();
    }
    for (const node of this.nodes.values()) if (node.mode === "fine") node.statics.step();
    if (online && now % EVERY === 0)
      this.pressure.check(
        [...this.nodes].filter(([, n]) => n.known && n.mode === "fine").map(([name]) => name),
      );
  }

  /** What systemd says, and what a kubelet does first. */
  private units(name: string, node: Machine): void {
    const host = this.host(name);
    if (!node.known) {
      node.posting = host.running("kubelet");
      if (node.mode !== "dead")
        node.mode = node.posting && host.running("containerd") ? "fine" : "unmanaged";
    }
    const contains = host.running("containerd");
    const { ran, contained } = node;
    node.ran = node.posting;
    node.contained = contains;
    if (node.off) return;
    const { journal } = node;
    if (contains !== contained) journal.unit("containerd", contains);
    else if (host.restarted("containerd")) journal.restarted("containerd");
    if (node.posting === ran) {
      if (host.restarted("kubelet")) journal.restarted("kubelet");
      return;
    }
    journal.unit("kubelet", node.posting);
    if (node.posting) node.statics.boot();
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
    return this.workers.get(pod.metadata.annotations?.[MIRROR] ?? uidOf(pod));
  }
  /** A program on a machine itself, in a pod with `hostNetwork`; undefined for another address. */
  onHost(ip: string, port: number, message: Message): Reply | undefined {
    const [name, node] = [...this.nodes].find(([, n]) => nodeAddress(n.index) === ip) ?? [];
    if (!node) return undefined;
    if (node.mode === "dead") return { error: "timeout" };
    for (const worker of this.workers.values()) {
      if (!worker.fixed || worker.pod["spec"].nodeName !== name) continue;
      const reply = this.serve(worker, port, message);
      if (reply.error !== "refused") return reply;
    }
    return { error: "refused" };
  }
  address(node: string): string {
    return nodeAddress(this.nodes.get(node)?.index ?? 0);
  }
  /** The power is off. */
  dead(node: string): boolean {
    return this.nodes.get(node)?.mode === "dead";
  }

  /** A connection that has arrived at the pod. */
  serve(worker: Worker, port: number, message: Message): Reply {
    if (this.modeOf(worker.pod) === "dead") return { error: "timeout" };
    for (const { process } of worker.slots) {
      if (!process || process.exitCode !== undefined) continue;
      const reply = process.app.serve?.(process, port, message);
      if (!reply) continue;
      const pem =
        message.protocol === "https" || message.tls
          ? process.app.certificate?.(process, port)
          : undefined;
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
