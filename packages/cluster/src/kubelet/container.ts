/** One container of a pod over all its restarts: pull, configure, start, probe, crash, wait, again. */
import type { App, Manifest, Output } from "../api";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { hash } from "../util/random";
import { iso } from "../util/time";
import { environment, expandAll } from "./env";
import type { Host } from "./host";
import { type Image, isOwn, parseImage } from "./images";
import type { Log } from "./logs";
import { Probe, type Target } from "./probe";
import type { Notes } from "./journal";
import { Process, type World } from "./process";
import type { Pull } from "./pull";
import type { Volume } from "./volumes";

/** Shorter than in Kubernetes, where it goes up to five minutes. */
export const MOST_BACKOFF = 60;
/** After so many good seconds the next crash is a first one again. */
const FORGIVEN = 120;
const RETRY = 5;
/** Until then the cluster has been running for long: our own images are on the nodes. */
const BOOT = 30;
const MIB = 2 ** 20;

/** What a container shares with the others of its pod. */
export interface Surroundings {
  store: Store;
  events: Notes;
  /** Why the image cannot be pulled for this pod. */
  pull(image: string): Pull;
  /** Of the node: pulled before. */
  cached: Set<string>;
  node: string;
  world: World;
  volumes: ReadonlyMap<string, Volume>;
  target(slot: Slot): Target;
  /** The machine, for hostPath volumes. */
  host: Host;
  /** Whether the API server takes what the kubelet writes. */
  online(): boolean;
  /** Writes the status of the pod. */
  report(pod: Manifest, status: Json): Manifest;
  /** The pod has ended, and nobody waits for it any more. */
  gone(pod: Manifest): void;
  /** `command`: that of the pod, in place of the image's own. */
  appOf(image: Image, command: readonly string[] | undefined): App;
  /** Whether the container has this program. */
  finds(process: Process, program: string): boolean;
  run(process: Process, argv: readonly string[], stdin: string): Output;
}

export class Slot {
  spec: Json;
  readonly init: boolean;
  /** Added by `kubectl debug`: never restarted, no part of the pod's phase. */
  readonly ephemeral: boolean;
  process: Process | undefined;
  /** `state` and `lastState` of the status. */
  state: Json = { waiting: { reason: "ContainerCreating" } };
  last: Json = {};
  restarts = 0;
  /** Of a pod from before the game: when its first process began. */
  since: string | undefined;
  ready = false;
  started = false;
  previous: Log | undefined;
  /** Ended for good. */
  done = false;
  exitCode: number | undefined;
  /** The status needs writing. */
  dirty = true;
  /** With "containerd://", as in the status. */
  id: string | undefined;
  /** Seconds that this restart waits, and that the next one will. */
  private delay = 0;
  private backoff = 0;
  private next = -Infinity;
  private pull: { until: number; backoff: number; error?: string } | undefined;
  private pulled = false;
  private readiness: Probe | undefined;
  private liveness: Probe | undefined;
  private startup: Probe | undefined;
  private limit = Infinity;
  private readonly around: Surroundings;

  constructor(around: Surroundings, spec: Json, init: boolean, ephemeral = false) {
    this.around = around;
    this.spec = spec;
    this.init = init;
    this.ephemeral = ephemeral;
    if (init) this.state = { waiting: { reason: "PodInitializing" } };
  }

  private get now(): number {
    return this.around.store.now;
  }
  get sidecar(): boolean {
    return this.init && this.spec.restartPolicy === "Always";
  }

  private event(
    type: "normal" | "warning",
    reason: string,
    message: string,
    detail = this.id,
  ): void {
    const { events, world, node } = this.around;
    const list = this.ephemeral
      ? "ephemeralContainers"
      : this.init
        ? "initContainers"
        : "containers";
    const field = `spec.${list}{${this.spec.name}}`;
    events[type](world.pod(), reason, message, { component: "kubelet", host: node }, field, detail);
  }

  private wait(reason: string, message?: string): void {
    const { waiting } = this.state;
    if (waiting?.reason === reason && waiting.message === message) return;
    if (this.state.terminated) this.last = { terminated: this.state.terminated };
    this.state = { waiting: { reason, ...(message && { message }) } };
    this.dirty = true;
  }

  /** One second. */
  step(): void {
    if (this.done) return;
    if (this.process) this.live(this.process);
    else if (this.now >= this.next) this.begin();
    else if (this.state.terminated && this.delay > 0) {
      const { name, namespace, uid } = this.around.world.pod().metadata;
      const id = `${this.spec.name} pod=${name}_${namespace}(${String(uid)})`;
      const text = `back-off ${this.delay}s restarting failed container=${id}`;
      this.wait("CrashLoopBackOff", text);
      this.event(
        "warning",
        "BackOff",
        `Back-off restarting failed container ${this.spec.name} in pod ${name}_${namespace}(${String(uid)})`,
        text,
      );
    }
  }

  /** It has been up for long when the game begins. */
  warm(): void {
    if (!this.process) return;
    this.started = true;
    this.ready = true;
    this.dirty = true;
    if (this.readiness) this.readiness.result = true;
  }
  /** The application alone, as when no kubelet looks. */
  coast(): void {
    const { process } = this;
    if (!process) return;
    process.app.tick?.(process);
    this.settle(process);
  }

  /** The process is gone without anybody having seen it end. */
  lose(): void {
    if (this.process) this.end(this.process, 255, "Unknown");
  }

  /** False while the image is not there. */
  private hasImage(): boolean {
    const { cached } = this.around;
    const { image, imagePullPolicy } = this.spec;
    if (this.pulled) return true;
    if (this.around.store.uptime <= BOOT && isOwn(image)) cached.add(image);
    const here = cached.has(image);
    if (here && imagePullPolicy !== "Always") {
      this.event("normal", "Pulled", `Container image "${image}" already present on machine`);
      return (this.pulled = true);
    }
    if (imagePullPolicy === "Never") {
      const text = `Container image "${image}" is not present with pull policy of Never`;
      this.event("warning", "ErrImageNeverPull", text);
      this.wait("ErrImageNeverPull", text);
      this.next = this.now + RETRY;
      return false;
    }
    if (!this.pull || (this.pull.error && this.now >= this.pull.until)) {
      this.event("normal", "Pulling", `Pulling image "${image}"`);
      const { error, missing } = this.around.pull(image);
      if (missing.length)
        this.event(
          "warning",
          "FailedToRetrieveImagePullSecret",
          `Unable to retrieve some image pull secrets (${missing.join(", ")}); attempting to pull the image may not succeed.`,
        );
      this.pull = {
        until: this.now + (here || error ? 1 : 1 + (hash(image) % 3)),
        backoff: this.pull?.backoff ?? 0,
      };
      if (error) this.refuse(error);
      return false;
    }
    if (this.pull.error) {
      const text = `Back-off pulling image "${image}"`;
      this.event("normal", "BackOff", text, text);
      this.event("warning", "Failed", "Error: ImagePullBackOff");
      this.wait(
        "ImagePullBackOff",
        `Back-off pulling image "${image}": ErrImagePull: ${this.pull.error}`,
      );
      this.next = this.pull.until;
      return false;
    }
    if (this.now < this.pull.until) return false;
    const h = hash(image);
    const took = here ? `${300 + (h % 400)}ms` : `${1 + (h % 3)}.${100 + (h % 900)}s`;
    const size = 9_000_000 + (h % 300_000_000);
    this.event(
      "normal",
      "Pulled",
      `Successfully pulled image "${image}" in ${took} (${took} including waiting). Image size: ${size} bytes.`,
    );
    cached.add(image);
    this.pull = undefined;
    return (this.pulled = true);
  }

  private refuse(error: string): void {
    const pull = this.pull!;
    pull.error = error;
    pull.backoff = Math.min(MOST_BACKOFF, pull.backoff * 2 || 10);
    pull.until = this.now + pull.backoff;
    this.event("warning", "Failed", `Failed to pull image "${this.spec.image}": ${error}`);
    this.event("warning", "Failed", "Error: ErrImagePull");
    this.wait("ErrImagePull", error);
    // Long enough to be seen.
    this.next = this.now + 3;
  }

  private begin(): void {
    const { store, world, volumes, appOf } = this.around;
    if (!this.hasImage()) return;
    const pod = world.pod();
    let env;
    try {
      env = environment(store, pod, this.spec);
    } catch (error) {
      const { message } = error as Error;
      this.event("warning", "Failed", `Error: ${message}`, "CreateContainerConfigError");
      this.wait("CreateContainerConfigError", message);
      this.next = this.now + RETRY;
      return;
    }
    const image = parseImage(this.spec.image);
    const command = this.spec.command?.length ? expandAll(this.spec.command, env) : undefined;
    const start = { tag: image.tag, command, args: expandAll(this.spec.args, env), env };
    const { requests = {}, limits = {} } = this.spec.resources ?? {};
    this.limit = limits.memory === undefined ? Infinity : quantity(limits.memory) / MIB;
    const usage = {
      cpu: 1 + (quantity(requests.cpu) || 0.05) * 1000 * 0.08,
      memory: Math.min(this.limit, quantity(requests.memory) / MIB || 60) * 0.35,
    };
    if (this.state.terminated) this.last = { terminated: this.state.terminated };
    const process = new Process(world, appOf(image, command), this.spec, start, volumes, usage);
    if (this.previous) this.restarts++;
    this.id = `containerd://${store.random.hex(64)}`;
    this.pulled = false;
    this.event("normal", "Created", `Created container: ${this.spec.name}`);
    const program = command?.[0];
    if (program && !this.around.finds(process, program)) {
      const text = `failed to create containerd task: failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process: error during container init: exec: "${program}": ${program.includes("/") ? "stat " + program + ": no such file or directory" : "executable file not found in $PATH"}`;
      this.event("warning", "Failed", `Error: ${text}: unknown`, "RunContainerError");
      this.end(process, 128, "StartError", `${text}: unknown`);
      return;
    }
    this.event("normal", "Started", `Started container ${this.spec.name}`);
    this.process = process;
    this.state = { running: { startedAt: (this.restarts === 0 && this.since) || iso(this.now) } };
    const probe = (spec: Json): Probe | undefined => (spec ? new Probe(spec, this.now) : undefined);
    this.readiness = probe(this.spec.readinessProbe);
    this.liveness = probe(this.spec.livenessProbe);
    this.startup = probe(this.spec.startupProbe);
    this.started = !this.startup;
    this.ready = this.started && !this.readiness;
    this.dirty = true;
    process.app.start?.(process);
    this.settle(process);
  }

  private live(process: Process): void {
    if (process.exitCode === undefined) process.app.tick?.(process);
    if (this.settle(process)) return;
    const target = this.around.target(this);
    const failed = (what: string, text: string): void =>
      this.event("warning", "Unhealthy", `${what} probe failed: ${text}`);
    if (!this.started) {
      const text = this.startup!.step(this.now, target);
      if (text) failed("Startup", text);
      if (this.startup!.result === false) this.kill(process, "startup");
      if (!this.startup!.result) return;
      this.started = true;
      this.ready = !this.readiness;
      this.dirty = true;
    }
    if (this.readiness) {
      const text = this.readiness.step(this.now, target);
      if (text) failed("Readiness", text);
      const ready = this.readiness.result === true;
      if (ready !== this.ready) {
        this.ready = ready;
        this.dirty = true;
      }
    }
    if (this.liveness) {
      const text = this.liveness.step(this.now, target);
      if (text) failed("Liveness", text);
      if (this.liveness.result === false) this.kill(process, "liveness");
    }
    // A program that a probe ran may have ended it.
    this.settle(process);
  }

  private kill(process: Process, probe: string): void {
    this.event(
      "normal",
      "Killing",
      `Container ${this.spec.name} failed ${probe} probe, will be restarted`,
    );
    this.end(process, 137, "Error");
  }

  /** True when the process is over. */
  private settle(process: Process): boolean {
    if (this.process !== process) return true;
    if (process.usage.memory > this.limit) this.end(process, 137, "OOMKilled");
    else if (process.exitCode !== undefined)
      this.end(process, process.exitCode, process.exitCode === 0 ? "Completed" : "Error");
    return this.process !== process;
  }

  private end(process: Process, code: number, reason: string, message?: string): void {
    process.exitCode ??= code;
    process.output.close();
    this.around.events.died(this.around.world.pod(), this.id ?? "", process.exitCode);
    this.previous = process.output;
    this.process = undefined;
    this.exitCode = code;
    this.ready = false;
    this.started = false;
    this.dirty = true;
    this.state = {
      terminated: {
        exitCode: code,
        reason,
        ...(message && { message }),
        startedAt:
          reason === "StartError"
            ? "1970-01-01T00:00:00Z"
            : (this.state.running?.startedAt ?? iso(process.startedAt)),
        finishedAt: iso(this.now),
        containerID: this.id,
      },
    };
    const policy = this.sidecar
      ? "Always"
      : this.ephemeral
        ? "Never"
        : this.around.world.pod()["spec"].restartPolicy;
    // An init container that is done stays done.
    const again =
      this.init && !this.sidecar
        ? code !== 0 && policy !== "Never"
        : policy === "Always" || (policy === "OnFailure" && code !== 0);
    if (!again) {
      this.done = true;
      return;
    }
    if (process.age >= FORGIVEN) this.backoff = 0;
    // The first restart comes at once, then after 10 s, 20 s, 40 s, a minute.
    this.delay = this.backoff;
    this.next = this.now + (this.delay || 1);
    this.backoff = Math.min(MOST_BACKOFF, this.backoff * 2 || 10);
  }

  /** The first process ends by itself: somebody typed `exit` into it. */
  quit(code: number): void {
    const { process } = this;
    if (process) this.end(process, code, code === 0 ? "Completed" : "Error");
  }

  /** What runs as the first process. */
  get argv(): string[] {
    const { process, spec } = this;
    if (!process) return [];
    const command = [...(process.command ?? []), ...process.args];
    return command.length || !spec.stdin ? command : ["sh"];
  }

  /** For a deleted pod, or a changed image. */
  stop(code = 0): void {
    const { process } = this;
    if (!process) return;
    this.end(process, process.exitCode ?? code, code === 0 ? "Completed" : "Error");
  }

  status(): Json {
    const { image, name } = this.spec;
    const { full } = parseImage(image);
    const digest = [1, 2, 3, 4, 5, 6, 7, 8]
      .map((n) => hash(`${n}${image}`).toString(16).padStart(8, "0"))
      .join("");
    return {
      ...(this.id && { containerID: this.id }),
      image,
      imageID: this.id ? `${full}@sha256:${digest}` : "",
      lastState: this.last,
      name,
      ready: this.ephemeral ? false : this.sidecar || !this.init ? this.ready : this.exitCode === 0,
      restartCount: this.restarts,
      started: this.started,
      state: this.state,
    };
  }

  /** The log that kubectl means; undefined when there is none. */
  log(previous: boolean): Log | undefined {
    return previous ? this.previous : (this.process?.output ?? this.previous);
  }

  /** After a change of the pod's spec. */
  respec(spec: Json): void {
    const changed = spec.image !== this.spec.image;
    this.spec = spec;
    if (!changed) return;
    this.pulled = false;
    this.pull = undefined;
    this.next = -Infinity;
    if (!this.process) return;
    this.event("normal", "Killing", `Container ${spec.name} definition changed, will be restarted`);
    this.backoff = 0;
    this.stop(137);
  }
}
