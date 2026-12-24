/** Static pods: the kubelet of a node runs what lies in its manifest directory, whoever else is down. */
import type { Manifest } from "../api";
import type { Host } from "../kubelet/host";
import type { Journal } from "../kubelet/journal";
import type { Worker } from "../kubelet/pod";
import { keyOf, type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { MANIFESTS } from "./manifests";
import { decodePod } from "./decode";
import { parseYaml } from "./yaml";

const CONFIG = "/var/lib/kubelet/config.yaml";
export const MIRROR = "kubernetes.io/config.mirror";
/** Seconds between two looks at files that make no sense. */
const CHECK = 20;

export interface Hands {
  store: Store;
  journal: Journal;
  /** Whether the API server takes writes, and there is a Node object. */
  online(): boolean;
  start(pod: Manifest): Worker;
}

export const isMirror = (pod: Manifest): boolean => Boolean(pod.metadata.annotations?.[MIRROR]);

export class StaticPods {
  private readonly host: Host;
  private readonly hands: Hands;
  private directory = MANIFESTS;
  private seen = -1;
  /** The texts that were read last: most files that change are others. */
  private texts = "";
  private wanted = new Map<string, Manifest>();
  /** File to its fault. */
  private readonly faults = new Map<string, string>();
  /** By the uid, which is the hash of the file. */
  private readonly workers = new Map<string, Worker>();
  private readonly leaving = new Set<string>();
  /** Mirror pods of this node in the API, by namespace/name. */
  readonly mirrors = new Set<string>();
  private refusedAt = -Infinity;

  constructor(host: Host, hands: Hands) {
    this.host = host;
    this.hands = hands;
  }

  /** The kubelet reads its own configuration when it starts, and only then. */
  boot(): void {
    let path: Json;
    try {
      path = parseYaml(this.host.file(CONFIG) ?? "")?.staticPodPath;
    } catch {
      path = undefined;
    }
    this.directory = typeof path === "string" ? path.replace(/\/$/, "") : MANIFESTS;
    this.seen = -1;
    this.texts = "";
  }

  step(): void {
    if (this.seen !== this.host.revision) this.read();
    else if (this.faults.size && this.hands.store.now % CHECK === 0) this.complain();
    for (const [uid, worker] of this.workers)
      if (!this.wanted.has(uid) && !this.leaving.has(uid)) this.end(uid, worker);
    for (const [uid, pod] of this.wanted) {
      const namesake = [...this.workers.values()].some((w) => keyOf(w.pod) === keyOf(pod));
      if (this.workers.has(uid) || namesake) continue;
      this.hands.journal.loop("ADD", "file", pod);
      this.workers.set(uid, this.hands.start(pod));
    }
    if (this.hands.online()) this.reflect();
  }

  private read(): void {
    this.seen = this.host.revision;
    const paths = this.host.files(this.directory);
    const texts = JSON.stringify(paths.map((path) => [path, this.host.file(path)]));
    if (texts === this.texts) return;
    this.texts = texts;
    this.wanted = new Map();
    const before = new Map(this.faults);
    this.faults.clear();
    const { length } = this.directory;
    for (const path of paths) {
      const name = path.slice(length + 1);
      if (name.startsWith(".") || name.includes("/")) continue;
      const found = decodePod(this.host.file(path) ?? "", path, this.host.name);
      if (typeof found === "string") this.faults.set(path, found);
      else {
        found.metadata.annotations!["kubernetes.io/config.seen"] = iso(
          this.hands.store.now,
        ).replace("Z", ".417081215Z");
        this.wanted.set(uidOf(found), found);
      }
    }
    if ([...this.faults].some(([path, fault]) => before.get(path) !== fault)) this.complain();
  }

  private complain(): void {
    for (const [path, fault] of this.faults)
      this.hands.journal.kubelet("E", "file.go:186", "Could not process manifest file", {
        err: `${path}: couldn't parse as pod(${fault}), please check config file`,
        path,
      });
  }

  /** The containers get their time to stop; `gone` follows. */
  private end(uid: string, worker: Worker): void {
    this.leaving.add(uid);
    this.hands.journal.loop("REMOVE", "file", worker.pod);
    const { metadata, spec } = worker.pod;
    worker.pod = {
      ...worker.pod,
      metadata: {
        ...metadata,
        deletionTimestamp: iso(this.hands.store.now),
        deletionGracePeriodSeconds: spec.terminationGracePeriodSeconds ?? 30,
      },
    };
  }
  gone(uid: string): void {
    this.workers.delete(uid);
    this.leaving.delete(uid);
  }

  /** `kubectl get pods` sees static pods only in this mirror. */
  private reflect(): void {
    const { store, journal } = this.hands;
    const mine = new Set<string>();
    for (const worker of this.workers.values()) {
      const key = keyOf(worker.pod);
      mine.add(key);
      const uid = uidOf(worker.pod);
      const found = store.at("pod", key);
      const fits = found?.metadata.annotations?.[MIRROR] === uid;
      if (found && fits && !found.metadata["deletionTimestamp"]) {
        if (found["status"] !== worker.pod["status"]) store.status(found, worker.pod["status"]);
        continue;
      }
      if (found && isMirror(found)) {
        journal.kubelet("I", "kubelet.go:3875", "Trying to delete pod", {
          pod: key,
          podUID: uidOf(found),
        });
        store.remove(found);
      }
      const { namespace } = worker.pod.metadata;
      const refusal =
        found && !isMirror(found)
          ? `pods "${worker.pod.metadata.name}" already exists`
          : store.get("namespace", "", namespace!)
            ? undefined
            : `namespaces "${namespace}" not found`;
      if (refusal === undefined) this.create(worker.pod);
      else if (store.now - this.refusedAt >= 10) {
        this.refusedAt = store.now;
        journal.kubelet("E", "kubelet.go:3894", "Failed creating a mirror pod", {
          err: refusal,
          pod: key,
        });
      }
    }
    for (const key of this.mirrors) {
      if (mine.has(key)) continue;
      const found = store.at("pod", key);
      if (found && isMirror(found)) store.remove(found);
      this.mirrors.delete(key);
    }
  }

  private create(pod: Manifest): void {
    const { store, journal } = this.hands;
    const node = store.get("node", "", this.host.name)!;
    journal.kubelet("I", "kubelet.go:3892", "Creating a mirror pod for static pod", {
      pod: keyOf(pod),
    });
    const { uid, deletionTimestamp: _, deletionGracePeriodSeconds: __, ...metadata } = pod.metadata;
    const priority = store.get("priorityclass", "", pod["spec"].priorityClassName ?? "");
    store.create({
      ...pod,
      metadata: {
        ...metadata,
        annotations: { ...metadata.annotations, [MIRROR]: String(uid) },
        ownerReferences: [
          {
            apiVersion: "v1",
            kind: "Node",
            name: node.metadata.name,
            uid: uidOf(node),
            controller: true,
          },
        ],
      },
      spec: {
        ...pod["spec"],
        enableServiceLinks: true,
        preemptionPolicy: "PreemptLowerPriority",
        priority: pod["spec"].priority ?? priority?.["value"] ?? 0,
      },
    });
  }
}
