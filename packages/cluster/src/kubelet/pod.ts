/** One pod on its node: volumes, then init containers, then containers; its status; its end. */
import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { uidOf } from "../store/store";
import { equal, type Json } from "../util/json";
import { hash } from "../util/random";
import { iso, seconds } from "../util/time";
import { Slot, type Surroundings } from "./container";
import { type Disk, filled } from "./disk";
import { type Disks, mount, MountError, type Volume } from "./volumes";

const RETRY = 5;

export class Worker {
  pod: Manifest;
  readonly slots: Slot[];
  readonly ip: string;
  /** From a file of the node: it runs without the API server. */
  readonly fixed: boolean;
  private readonly around: Surroundings;
  private readonly disks: Disks;
  private readonly volumes: Map<string, Volume>;
  private mounted = false;
  private tryAt = -Infinity;
  /** When changed ConfigMaps and Secrets get into the mounted files. */
  private refreshAt: number | undefined;
  private stopAt: number | undefined;
  /** The status needs writing. */
  dirty = true;
  private readonly startTime: string;

  constructor(
    pod: Manifest,
    ip: string,
    disks: Disks,
    around: (worker: Worker, volumes: Map<string, Volume>) => Surroundings,
  ) {
    this.pod = pod;
    this.ip = ip;
    this.fixed = pod.metadata.annotations?.["kubernetes.io/config.source"] === "file";
    this.disks = disks;
    this.volumes = new Map();
    this.around = around(this, this.volumes);
    const { store } = this.around;
    const born = pod.metadata["creationTimestamp"] as string | undefined;
    const old = store.past.old(pod, store.now);
    this.startTime = old && born ? born : iso(store.now);
    this.slots = [
      ...(pod["spec"].initContainers ?? []).map((c: Json) => new Slot(this.around, c, true)),
      ...pod["spec"].containers.map((c: Json) => new Slot(this.around, c, false)),
    ];
    if (old) for (const s of this.slots) s.since = iso(seconds(this.startTime) + 4);
    if (pod["spec"].initContainers?.length)
      for (const s of this.slots) if (!s.init) s.state = { waiting: { reason: "PodInitializing" } };
  }

  get running(): Slot[] {
    return this.slots.filter((s) => s.process);
  }

  /** Why the kubelet gave the pod up. */
  private evicted: string | undefined;
  private disrupted = false;

  volumeBytes(name: string): number {
    return filled(this.diskOf(name) ?? {});
  }
  diskOf(name: string): Disk | undefined {
    return this.volumes.get(name)?.disk;
  }

  /** The containers stop, what they wrote goes, the pod stays behind as Failed. */
  evict(message: string, pressure = false): void {
    if (this.evicted) return;
    const { events, node } = this.around;
    const source = { component: "kubelet", host: node };
    events.warning(this.pod, "Evicted", message, source);
    for (const { spec, id } of this.running)
      events.normal(
        this.pod,
        "Killing",
        `Stopping container ${spec.name}`,
        source,
        `spec.containers{${spec.name}}`,
        id,
      );
    this.evicted = message;
    this.disrupted = pressure;
    this.close();
    this.volumes.clear();
    this.publish();
  }

  /** Bytes on the node's disk: emptyDirs and what the containers wrote. */
  ephemeral(): number {
    let sum = 0;
    for (const v of this.pod["spec"].volumes ?? [])
      if (v.emptyDir && v.emptyDir.medium !== "Memory")
        sum += filled(this.volumes.get(v.name)?.disk ?? {});
    for (const s of this.slots) sum += s.process ? filled(s.process.root) : 0;
    return sum;
  }

  /** The store has a new version of the pod. */
  see(pod: Manifest): void {
    const old = this.pod;
    this.pod = pod;
    if (old["spec"] === pod["spec"] || equal(old["spec"], pod["spec"])) return;
    for (const spec of pod["spec"].ephemeralContainers ?? [])
      if (!this.slots.some((s) => s.spec.name === spec.name)) {
        this.slots.push(new Slot(this.around, spec, false, true));
        this.dirty = true;
      }
    for (const spec of [...(pod["spec"].initContainers ?? []), ...pod["spec"].containers])
      this.slots.find((s) => s.spec.name === spec.name)?.respec(spec);
  }

  uses(kind: "configMap" | "secret", name: string): boolean {
    const is = (v: Json): boolean => (v?.[kind]?.name ?? v?.[kind]?.secretName) === name;
    return (this.pod["spec"].volumes ?? []).some(
      (v: Json) => is(v) || v.projected?.sources?.some(is),
    );
  }
  refreshSoon(): void {
    this.refreshAt ??= this.around.store.now + 5 + (hash(uidOf(this.pod)) % 10);
  }

  /** Without a kubelet: what runs goes on, nothing is started, stopped or reported. */
  coast(): void {
    for (const slot of this.slots) slot.coast();
  }
  /** The machine was off. */
  reboot(): void {
    for (const slot of this.slots) slot.lose();
  }

  step(): void {
    const { store, online } = this.around;
    const { now } = store;
    if (this.pod.metadata["deletionTimestamp"]) {
      this.leave();
      return;
    }
    if (/Succeeded|Failed/.test(this.pod["status"]?.phase)) {
      if (this.dirty) this.publish();
      return;
    }
    if (!this.mounted && now >= this.tryAt) this.mount();
    if (this.refreshAt !== undefined && now >= this.refreshAt && online()) this.refresh();
    if (this.mounted) this.work();
    if (this.dirty || this.slots.some((s) => s.dirty)) this.publish();
  }

  private work(): void {
    let ready = true;
    for (const slot of this.slots) {
      if (slot.ephemeral) {
        slot.step();
        continue;
      }
      if (!slot.init && !ready) return;
      // One init container after the other; a sidecar only has to be up.
      if (slot.init && !ready) continue;
      slot.step();
      if (slot.init) ready = slot.sidecar ? slot.started : slot.done && slot.exitCode === 0;
    }
  }

  private mount(): void {
    const { store, events, node } = this.around;
    for (const v of this.pod["spec"].volumes ?? []) {
      if (this.volumes.has(v.name)) continue;
      try {
        this.volumes.set(
          v.name,
          v.hostPath
            ? this.around.host.volume(v, this.disks.node(node))
            : mount(store, this.disks, this.pod, v),
        );
        const claim =
          v.persistentVolumeClaim &&
          store.get(
            "persistentvolumeclaim",
            this.pod.metadata.namespace,
            v.persistentVolumeClaim.claimName,
          );
        if (claim)
          events.normal(
            this.pod,
            "SuccessfulAttachVolume",
            `AttachVolume.Attach succeeded for volume "${claim["spec"].volumeName}"`,
            { component: "attachdetach-controller" },
          );
      } catch (error) {
        if (!(error instanceof MountError)) throw error;
        const attach = error.reason === "FailedAttachVolume";
        events.warning(
          this.pod,
          error.reason,
          error.message,
          attach ? { component: "attachdetach-controller" } : { component: "kubelet", host: node },
        );
        this.tryAt = store.now + RETRY;
        return;
      }
    }
    this.mounted = true;
    this.dirty = true;
  }

  private refresh(): void {
    this.refreshAt = undefined;
    for (const v of this.pod["spec"].volumes ?? []) {
      const old = this.volumes.get(v.name);
      if (!old?.files) continue;
      try {
        // In place: the containers hold this very object.
        old.files = mount(this.around.store, this.disks, this.pod, v).files!;
      } catch (error) {
        if (!(error instanceof MountError)) throw error;
        this.around.events.warning(this.pod, error.reason, error.message, {
          component: "kubelet",
          host: this.around.node,
        });
      }
    }
  }

  /** The kubelet stops the containers, then the API server may forget the pod. */
  private leave(): void {
    const { store, events, node } = this.around;
    if (this.stopAt === undefined) {
      const grace = (this.pod.metadata["deletionGracePeriodSeconds"] as number | undefined) ?? 30;
      this.stopAt = store.now + Math.min(grace, 1 + (hash(uidOf(this.pod)) % 2));
      for (const { spec, id } of this.running)
        events.normal(
          this.pod,
          "Killing",
          `Stopping container ${spec.name}`,
          { component: "kubelet", host: node },
          `spec.containers{${spec.name}}`,
          id,
        );
    }
    if (store.now < this.stopAt) return;
    this.close();
    if (!this.fixed && !this.around.online()) return;
    if ((this.pod.metadata["finalizers"] as string[] | undefined)?.length) {
      if (this.slots.some((s) => s.dirty)) this.publish();
      return;
    }
    this.around.gone(this.pod);
  }

  close(): void {
    for (const slot of this.slots) {
      slot.stop();
      slot.done = true;
    }
  }

  private phase(main: readonly Slot[], inits: readonly Slot[]): string {
    if (this.evicted) return "Failed";
    if (inits.some((s) => !s.sidecar && s.done && s.exitCode !== 0)) return "Failed";
    if (inits.some((s) => (s.sidecar ? !s.started : !s.done))) return "Pending";
    if (main.every((s) => s.done))
      return main.every((s) => s.exitCode === 0) ? "Succeeded" : "Failed";
    if (main.some((s) => s.state.waiting && !s.previous)) return "Pending";
    return "Running";
  }

  private publish(): void {
    const { store, node } = this.around;
    // What it could not report it reports when somebody listens again.
    this.dirty = !this.fixed && !this.around.online();
    if (this.dirty) return;
    for (const s of this.slots) s.dirty = false;
    const inits = this.slots.filter((s) => s.init);
    const main = this.slots.filter((s) => !s.init && !s.ephemeral);
    const debug = this.slots.filter((s) => s.ephemeral);
    const phase = this.phase(main, inits);
    const over = phase === "Succeeded" || phase === "Failed";
    const initialized = inits.every((s) => (s.sidecar ? s.started : s.done && s.exitCode === 0));
    const unready = main.filter((s) => !s.ready).map((s) => s.spec.name);
    const ready = unready.length === 0 && !over;
    const why =
      phase === "Succeeded"
        ? { reason: "PodCompleted" }
        : {
            reason: "ContainersNotReady",
            message: `containers with unready status: [${unready.join(" ")}]`,
          };
    let conditions: Json[] = this.pod["status"]?.conditions ?? [];
    const set = (type: string, ok: boolean, more?: { reason: string; message?: string }): void => {
      conditions = withCondition(
        conditions,
        { type, status: ok ? "True" : "False", ...(!ok && more) },
        store.now,
      );
    };
    set("PodReadyToStartContainers", this.mounted && !over);
    set("Initialized", initialized, {
      reason: "ContainersNotInitialized",
      message: `containers with incomplete status: [${inits
        .filter((s) => s.exitCode !== 0)
        .map((s) => s.spec.name)
        .join(" ")}]`,
    });
    set("Ready", ready, why);
    set("ContainersReady", ready, why);
    if (this.disrupted)
      conditions = withCondition(
        conditions,
        {
          type: "DisruptionTarget",
          status: "True",
          reason: "TerminationByKubelet",
          message: this.evicted!,
        },
        store.now,
      );
    const host = store.get("node", "", node)?.["status"]?.addresses?.[0]?.address;
    this.pod = this.around.report(this.pod, {
      ...this.pod["status"],
      phase,
      conditions: conditions.map((c) => ({ lastProbeTime: null, ...c })),
      hostIP: host,
      hostIPs: [{ ip: host }],
      ...(this.mounted && { podIP: this.ip, podIPs: [{ ip: this.ip }] }),
      startTime: this.startTime,
      // Without container states `kubectl get pods` says "Evicted".
      ...(this.evicted
        ? { reason: "Evicted", message: this.evicted, containerStatuses: undefined }
        : {
            ...(inits.length > 0 && { initContainerStatuses: inits.map((s) => s.status()) }),
            containerStatuses: main.map((s) => s.status()),
            ...(debug.length > 0 && {
              ephemeralContainerStatuses: debug.map((s) => s.status()),
            }),
          }),
    });
  }
}
