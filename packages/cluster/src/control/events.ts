/** `kubectl get events`: the same thing again only raises the count. */
import type { Manifest } from "../api";
import { keyOf, type Store, uidOf } from "../store/store";
import { iso, seconds, START } from "../util/time";

const TTL = 3600;

export interface Source {
  component: string;
  host?: string;
}

export class Recorder {
  private readonly store: Store;
  private readonly known = new Map<string, string>();
  private swept = -Infinity;
  private last = 0n;
  constructor(store: Store) {
    this.store = store;
  }

  normal(object: Manifest, reason: string, message: string, source: Source, field?: string): void {
    this.record("Normal", object, reason, message, source, field);
  }
  warning(object: Manifest, reason: string, message: string, source: Source, field?: string): void {
    this.record("Warning", object, reason, message, source, field);
  }

  private record(
    type: "Normal" | "Warning",
    about: Manifest,
    reason: string,
    message: string,
    source: Source,
    field?: string,
  ): void {
    const { store } = this;
    // Long forgotten.
    if (store.past.old(about, store.now)) return;
    const time = iso(store.now);
    // Each refused try has a pod name of its own; it is still the same complaint.
    const same = message
      .replace(/\b(pods? )"[^"]*"/, "$1")
      .replace(/, used: .*?(?=, limited:)/, "");
    const id = [uidOf(about), type, reason, same, source.host, field].join("|");
    const old = this.known.get(id);
    const before = old && store.at("event", old);
    if (before) {
      store.update({ ...before, message, count: before["count"] + 1, lastTimestamp: time });
      return;
    }
    const namespace = about.metadata.namespace ?? "default";
    // A namespace that ends takes no new events.
    if (store.get("namespace", "", namespace)?.metadata["deletionTimestamp"]) return;
    const made = store.create({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name: `${about.metadata.name}.${this.stamp()}`, namespace },
      involvedObject: {
        kind: about.kind,
        ...(about.metadata.namespace && { namespace }),
        name: about.metadata.name,
        uid: uidOf(about),
        apiVersion: about.apiVersion,
        resourceVersion: about.metadata["resourceVersion"],
        ...(field && { fieldPath: field }),
      },
      reason,
      message,
      source,
      firstTimestamp: time,
      lastTimestamp: time,
      count: 1,
      type,
      eventTime: null,
      reportingComponent: source.component,
      reportingInstance: source.host ?? "",
    });
    this.known.set(id, keyOf(made));
  }

  /** The nanosecond, as the names of events end: in a list they stand in their order. */
  private stamp(): string {
    const { now, random } = this.store;
    const jitter = BigInt(Number.parseInt(random.hex(16).slice(0, 5), 16) + 1);
    const second = BigInt(START + now * 1000) * 1_000_000n;
    this.last = (second > this.last ? second : this.last) + jitter;
    return this.last.toString(16);
  }

  /** Forgets events after an hour, as Kubernetes does. */
  sweep(): void {
    if (this.store.now - this.swept < 60) return;
    this.swept = this.store.now;
    for (const event of this.store.list("event"))
      if (this.store.now - seconds(event["lastTimestamp"]) > TTL) this.store.remove(event);
    for (const [id, key] of this.known) if (!this.store.at("event", key)) this.known.delete(id);
  }
}
