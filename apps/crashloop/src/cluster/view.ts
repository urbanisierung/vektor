/** The cluster as the page sees it: a copy of all objects, at most a quarter of a second old. */
import type { Manifest, Ref } from "@vektor/cluster";

export function refOf({ kind, metadata }: Pick<Manifest, "kind" | "metadata">): Ref {
  const own = `${kind.toLowerCase()}/${metadata.name}`;
  return metadata.namespace ? `${metadata.namespace}/${own}` : own;
}

const kindOf = (ref: Ref): string => ref.split("/").at(-2) ?? "";

export type ChangeListener = (changed: readonly Manifest[], gone: readonly Ref[]) => void;

export interface ClusterView {
  /** Seconds since the cluster started. */
  readonly now: number;
  readonly revision: number;
  /** `kind` in lower case and singular. Allocates: call it on changes, not every frame. */
  list(kind: string, namespace?: string): Manifest[];
  get(ref: Ref): Manifest | undefined;
  /** Calls back after every change, and at once with all there is. Returns the way to stop it. */
  onChange(listener: ChangeListener): () => void;
}

export interface Changes {
  now: number;
  revision: number;
  changed: readonly Manifest[];
  gone: readonly Ref[];
  /** `changed` is everything: what is not in it is gone. */
  fresh?: true;
}

export function createView(): ClusterView & { take(changes: Changes): void } {
  const kinds = new Map<string, Map<Ref, Manifest>>();
  const listeners = new Set<ChangeListener>();
  let now = 0;
  let revision = 0;
  return {
    get now() {
      return now;
    },
    get revision() {
      return revision;
    },
    list(kind, namespace) {
      const all = [...(kinds.get(kind)?.values() ?? [])];
      return namespace === undefined ? all : all.filter((m) => m.metadata.namespace === namespace);
    },
    get: (ref) => kinds.get(kindOf(ref))?.get(ref),
    onChange(listener) {
      listeners.add(listener);
      const all = [...kinds.values()].flatMap((of) => [...of.values()]);
      if (all.length > 0) listener(all, []);
      return () => listeners.delete(listener);
    },
    take(changes) {
      ({ now, revision } = changes);
      const { changed } = changes;
      let { gone } = changes;
      if (changes.fresh) {
        const stays = new Set(changed.map(refOf));
        gone = [...kinds.values()].flatMap((of) => [...of.keys()].filter((ref) => !stays.has(ref)));
      }
      // Gone first: an object may be deleted and made again between two looks.
      for (const ref of gone) kinds.get(kindOf(ref))?.delete(ref);
      for (const manifest of changed) {
        const kind = manifest.kind.toLowerCase();
        let of = kinds.get(kind);
        if (!of) kinds.set(kind, (of = new Map()));
        of.set(refOf(manifest), manifest);
      }
      if (changed.length + gone.length > 0) for (const tell of listeners) tell(changed, gone);
    },
  };
}
