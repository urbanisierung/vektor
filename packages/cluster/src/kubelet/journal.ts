/** What `journalctl -u kubelet` and `-u containerd` show: the kubelet writes down what it does. */
import type { Manifest } from "../api";
import type { Recorder, Source } from "../control/events";
import { uidOf } from "../store/store";
import { Clock, klog, says } from "../util/klog";
import { hash } from "../util/random";
import { iso } from "../util/time";
import type { Host } from "./host";

/** Where a kubelet tells what happens to a pod: to the events, and to its journal. */
export interface Notes {
  /** `detail`: what only the journal knows, such as the id of the container. */
  normal(
    object: Manifest,
    reason: string,
    message: string,
    source: Source,
    field?: string,
    detail?: string,
  ): void;
  warning: Notes["normal"];
  died(pod: Manifest, id: string, code: number): void;
}

export const PID = { kubelet: 812, containerd: 641 } as const;
const TITLE = {
  kubelet: "kubelet: The Kubernetes Node Agent",
  containerd: "containerd container runtime",
} as const;
export type Unit = keyof typeof PID;

const API = "https://api.hyperloaf.example:6443";
/** What the client in the kubelet makes of it: a lost connection, or the answer of the API server. */
const failure = (method: string, path: string, trouble: string): string =>
  trouble.startsWith("dial") ? `${method} "${API}${path}": ${trouble}` : trouble;
const CONDITIONS = ["MemoryPressure", "DiskPressure", "PIDPressure", "Ready"];
/** The patch with which a kubelet reports that nothing has changed. */
const heartbeat = (now: number): string =>
  JSON.stringify({
    status: {
      "$setElementOrder/conditions": CONDITIONS.map((type) => ({ type })),
      conditions: CONDITIONS.map((type) => ({ lastHeartbeatTime: iso(now), type })),
    },
  });
const bare = (id = ""): string => id.replace("containerd://", "");

export class Journal implements Notes {
  private readonly host: Host;
  private readonly now: () => number;
  private readonly isOld: () => boolean;
  private readonly events: Recorder;
  /** Why the API server does not answer; undefined while it does. */
  private readonly trouble: () => string | undefined;
  private complained = -Infinity;
  private readonly clocks = { kubelet: new Clock(), containerd: new Clock() };

  constructor(
    host: Host,
    store: { readonly now: number; readonly uptime: number },
    events: Recorder,
    trouble: () => string | undefined,
  ) {
    this.host = host;
    this.now = () => store.now;
    this.isOld = () => store.uptime > 0;
    this.events = events;
    this.trouble = trouble;
  }

  private write(unit: Unit, who: string, text: string): void {
    const now = this.now();
    const [, month, day, time] = /-(\d\d)-(\d\d)T([\d:]+)/.exec(iso(now))!;
    const name = month === "03" ? "Mar" : new Date(iso(now)).toDateString().slice(4, 7);
    this.host.logOf(unit).write(now, `${name} ${day} ${time} ${this.host.name} ${who}: ${text}`);
  }
  /** `at`: file and line of the kubelet's source. */
  kubelet(level: "I" | "W" | "E", at: string, message: string, more: object = {}): void {
    if (!this.host.running("kubelet")) return;
    const text = says(message, { ...more });
    const micros = this.clocks.kubelet.micros(this.now(), text);
    const line = klog(level, this.now(), micros, PID.kubelet, at, text);
    this.write("kubelet", `kubelet[${PID.kubelet}]`, line);
  }
  containerd(level: "info" | "error", message: string, error?: string): void {
    if (!this.host.running("containerd")) return;
    const micros = this.clocks.containerd.micros(this.now(), message);
    const time = iso(this.now()).replace("Z", `.${micros}417Z`);
    const more = error ? ` error=${JSON.stringify(error)}` : "";
    this.write(
      "containerd",
      `containerd[${PID.containerd}]`,
      `time="${time}" level=${level} msg=${JSON.stringify(message)}${more}`,
    );
  }

  /** systemd's own words. */
  unit(unit: Unit, running: boolean): void {
    const say = (text: string): void => this.write(unit, "systemd[1]", text);
    if (!running) {
      say(`Stopping ${unit}.service - ${TITLE[unit]}...`);
      say(`${unit}.service: Deactivated successfully.`);
      say(`Stopped ${unit}.service - ${TITLE[unit]}.`);
      return;
    }
    say(`Started ${unit}.service - ${TITLE[unit]}.`);
    if (unit === "containerd") {
      this.containerd("info", "starting containerd");
      this.containerd("info", "serving... address=/run/containerd/containerd.sock");
      this.containerd("info", "containerd successfully booted in 0.042717s");
      return;
    }
    this.kubelet("I", "server.go:529", "Kubelet version", { kubeletVersion: "v1.38.0" });
    this.kubelet("I", "kubelet.go:413", "Adding static pod path", {
      path: "/etc/kubernetes/manifests",
    });
    this.kubelet("I", "kubelet.go:424", "Adding apiserver pod source");
    this.kubelet("I", "kubelet.go:2915", "Starting kubelet main sync loop");
    this.register();
  }

  restarted(unit: Unit): void {
    this.unit(unit, false);
    this.unit(unit, true);
  }

  register(): void {
    const node = { name: this.host.name };
    this.kubelet("I", "kubelet_node_status.go:75", "Attempting to register node", {
      node: node.name,
    });
    // The cluster is older than its first second.
    const trouble = this.isOld() ? this.trouble() : undefined;
    if (trouble)
      this.kubelet("E", "kubelet_node_status.go:108", "Unable to register node with API server", {
        err: failure("Post", "/api/v1/nodes", trouble),
        node: node.name,
      });
    else
      this.kubelet("I", "kubelet_node_status.go:78", "Successfully registered node", {
        node: node.name,
      });
  }

  /** Every ten seconds without the API server. */
  offline(): void {
    const { name } = this.host;
    const trouble = this.trouble();
    if (!trouble) return;
    // It answers, but takes nothing.
    const full = trouble.startsWith("etcdserver");
    this.kubelet("E", "kubelet_node_status.go:486", "Error updating node status, will retry", {
      err: full
        ? `failed to patch status ${JSON.stringify(heartbeat(this.now()))} for node "${name}": ${trouble}`
        : `error getting node "${name}": ${failure("Get", `/api/v1/nodes/${name}?resourceVersion=0&timeout=10s`, trouble)}`,
    });
    this.kubelet("E", "kubelet_node_status.go:472", "Unable to update node status", {
      err: "update node status exceeds retry count",
    });
    if (full) {
      this.kubelet("E", "controller.go:260", "Failed to update lease", { err: trouble });
      return;
    }
    this.kubelet("E", "controller.go:208", "Failed to ensure lease exists, will retry", {
      err: failure(
        "Get",
        `/apis/coordination.k8s.io/v1/namespaces/kube-node-lease/leases/${name}?timeout=10s`,
        trouble,
      ),
      interval: "7s",
    });
  }

  loop(what: "ADD" | "DELETE" | "REMOVE" | "UPDATE", source: "api" | "file", pod: Manifest): void {
    const line = { ADD: 3002, UPDATE: 3009, REMOVE: 3012, DELETE: 3018 }[what];
    this.kubelet("I", `kubelet.go:${line}`, `SyncLoop ${what}`, { source, pods: [nameOf(pod)] });
  }

  died(pod: Manifest, id: string, code: number): void {
    this.kubelet("I", "generic.go:422", "Generic (PLEG): container finished", {
      podID: uidOf(pod),
      containerID: bare(id),
      exitCode: code,
    });
    this.pleg(pod, "ContainerDied", id);
  }
  private pleg(pod: Manifest, type: string, id: string): void {
    this.kubelet("I", "kubelet.go:3030", "SyncLoop (PLEG): event for pod", {
      pod: nameOf(pod),
      event: { ID: uidOf(pod), Type: type, Data: bare(id) },
    });
  }

  normal(...note: Parameters<Notes["normal"]>): void {
    this.note("normal", note);
  }
  warning(...note: Parameters<Notes["normal"]>): void {
    this.note("warning", note);
  }

  private note(type: "normal" | "warning", note: Parameters<Notes["normal"]>): void {
    const [object, reason, message, source, field, detail] = note;
    if (source.component === "kubelet") this.tell(object, reason, message, field, detail);
    const trouble = this.trouble();
    if (!trouble) {
      this.events[type](object, reason, message, source, field);
      return;
    }
    if (this.now() - this.complained < 10) return;
    this.complained = this.now();
    this.kubelet("E", "event.go:368", "Unable to write event (may retry after sleeping)", {
      err: failure(
        "Post",
        `/api/v1/namespaces/${object.metadata.namespace ?? "default"}/events`,
        trouble,
      ),
      reason,
      object: nameOf(object),
    });
  }

  private tell(pod: Manifest, reason: string, message: string, field = "", detail = ""): void {
    const containerName = /\{(.+)\}/.exec(field)?.[1] ?? "";
    const about = { pod: nameOf(pod), podUID: uidOf(pod) };
    const skip = (why: string, text: string): void =>
      this.kubelet("E", "pod_workers.go:1379", "Error syncing pod, skipping", {
        err: `failed to "StartContainer" for "${containerName}" with ${why}: ${JSON.stringify(text)}`,
        ...about,
      });
    const id = bare(detail);
    switch (reason) {
      case "Pulling":
        this.containerd("info", message.replace("Pulling image", "PullImage"));
        return;
      case "Pulled":
        if (message.startsWith("Success"))
          this.containerd(
            "info",
            `PullImage ${/"[^"]+"/.exec(message)![0]} returns image reference`,
          );
        return;
      case "Created":
        this.containerd(
          "info",
          `CreateContainer within sandbox "${sandbox(pod)}" for &ContainerMetadata{Name:${containerName},Attempt:0,} returns container id "${id}"`,
        );
        return;
      case "Started":
        this.containerd("info", `StartContainer for "${id}" returns successfully`);
        this.pleg(pod, "ContainerStarted", id);
        return;
      case "Killing":
        this.kubelet("I", "kuberuntime_container.go:988", "Killing container with a grace period", {
          ...about,
          containerName,
          containerID: detail,
          gracePeriod: pod["spec"].terminationGracePeriodSeconds ?? 30,
        });
        this.containerd("info", `StopContainer for "${id}" with timeout 30 (s)`);
        return;
      case "Unhealthy": {
        const [, probeType, output] = /^(\w+) probe failed: ([\s\S]*)$/.exec(message) ?? [];
        this.kubelet("I", "prober.go:129", "Probe failed", {
          probeType,
          ...about,
          containerName,
          probeResult: "failure",
          output,
        });
        return;
      }
      case "BackOff":
        if (detail)
          skip(
            message.startsWith("Back-off pulling") ? "ImagePullBackOff" : "CrashLoopBackOff",
            detail,
          );
        return;
      case "Failed": {
        const [, image, err] = /^Failed to pull image "([^"]+)": ([\s\S]*)$/.exec(message) ?? [];
        if (image) {
          this.containerd("error", `PullImage "${image}" failed`, err);
          this.kubelet("E", "log.go:32", "PullImage from image service failed", { err, image });
          this.kubelet("E", "kuberuntime_image.go:44", "Failed to pull image", { err, image });
          skip("ErrImagePull", err ?? "");
        } else if (!/ErrImagePull|ImagePullBackOff/.test(message))
          skip(detail || "CreateContainerConfigError", message.replace(/^Error: /, ""));
        return;
      }
      case "FailedMount":
        this.kubelet(
          "E",
          "kubelet.go:2426",
          "Unable to attach or mount volumes for pod; skipping pod",
          {
            err: message,
            pod: about.pod,
          },
        );
        return;
      case "Evicted":
        this.kubelet(
          "I",
          "eviction_manager.go:627",
          "Eviction manager: pod is evicted successfully",
          {
            pod: about.pod,
          },
        );
        return;
      default:
        this.kubelet("I", "event.go:389", "Event occurred", {
          object: about.pod,
          kind: pod.kind,
          type: "Normal",
          reason,
          message,
        });
    }
  }
}

const nameOf = ({ metadata: { namespace, name } }: Manifest): string =>
  namespace ? `${namespace}/${name}` : name;

/** The id of the pod's sandbox. */
const sandbox = (pod: Manifest): string =>
  [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) =>
      hash(`${n}/${uidOf(pod)}`)
        .toString(16)
        .padStart(8, "0"),
    )
    .join("");
