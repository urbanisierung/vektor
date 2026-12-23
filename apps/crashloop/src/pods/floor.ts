/** Which pod stands where, and how big it is right now. No engine. */
import type { Manifest, Ref } from "@vektor/cluster";
import { homeOf, slotAt } from "../building/homes";
import { refOf } from "../cluster/view";
import { type PodStateId, podState } from "./state";

export const MAX_PODS = 256;
/** Seconds to grow and to vanish. */
const GROW = 0.5;

export interface Standing {
  ref: Ref;
  state: PodStateId;
  /** Index in `PodFloor.pods` and of the instance; free again when the pod has vanished. */
  readonly index: number;
  /** Place within its namespace. */
  slot: number;
  namespace: string;
  /** Middle of its bottom. */
  readonly at: Float32Array;
  /** 0..1 */
  size: number;
  gone: boolean;
}

export class PodFloor {
  /** Null where nobody stands. */
  readonly pods: (Standing | null)[] = Array.from({ length: MAX_PODS }, () => null);
  private readonly byRef = new Map<Ref, Standing>();
  /** Something looks different since the last `clean`. */
  dirty = false;

  get count(): number {
    return this.byRef.size;
  }

  get(ref: Ref): Standing | undefined {
    return this.byRef.get(ref);
  }

  /** For `ClusterView.onChange`. */
  take(changed: readonly Manifest[], gone: readonly Ref[]): void {
    for (const ref of gone) {
      const pod = this.byRef.get(ref);
      if (!pod) continue;
      pod.gone = true;
      this.byRef.delete(ref); // the same name may come back while this one shrinks
    }
    for (const manifest of changed) if (manifest.kind === "Pod") this.show(manifest);
  }

  /** Once per frame. Does not allocate. */
  update(dt: number): void {
    for (let i = 0; i < MAX_PODS; i++) {
      const pod = this.pods[i];
      if (!pod || (!pod.gone && pod.size === 1)) continue;
      pod.size = Math.max(0, Math.min(1, pod.size + (pod.gone ? -dt : dt) / GROW));
      if (pod.gone && pod.size === 0) this.pods[i] = null;
      this.dirty = true;
    }
  }

  private show(manifest: Manifest): void {
    const ref = refOf(manifest);
    const state = podState(manifest);
    const known = this.byRef.get(ref);
    if (known) {
      if (known.state !== state) this.dirty = true;
      known.state = state;
      return;
    }
    const index = this.pods.indexOf(null);
    if (index < 0) return; // more than anybody can count anyway
    const namespace = manifest.metadata.namespace ?? "default";
    const taken = new Set<number>();
    for (const p of this.pods) if (p?.namespace === namespace) taken.add(p.slot);
    let slot = 0;
    while (taken.has(slot)) slot++;
    const at = new Float32Array(3);
    slotAt(homeOf(namespace), slot, at);
    const pod: Standing = { ref, state, index, slot, namespace, at, size: 0, gone: false };
    this.pods[index] = pod;
    this.byRef.set(ref, pod);
    this.dirty = true;
  }
}
