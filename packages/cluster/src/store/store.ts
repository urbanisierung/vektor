/**
 * The etcd of the cluster. An object in here is never changed in place: a write puts a new one, so
 * whoever holds an old one (a watch, a comparison) keeps what it saw.
 */
import type { Manifest, Ref } from "../api";
import { clone, equal, type Json } from "../util/json";
import type { Random } from "../util/random";
import { type Kind, Kinds } from "./kinds";
import { Past } from "./past";

export interface Change {
  revision: number;
  type: "ADDED" | "MODIFIED" | "DELETED";
  kind: Kind;
  object: Manifest;
  old?: Manifest;
  /** Nobody deleted it: the data of the cluster was replaced. */
  lost?: boolean;
}

/** Changes that a watch can ask for again. */
const KEPT = 20_000;

export const keyOf = (object: Manifest): string =>
  `${object.metadata.namespace ?? ""}/${object.metadata.name}`;
/** "ns/name" in its two parts; "" as namespace for what has none. */
export const splitKey = (key: string): [namespace: string, name: string] => {
  const at = key.indexOf("/");
  return [key.slice(0, at), key.slice(at + 1)];
};
export const uidOf = (object: Manifest): string => object.metadata["uid"] as string;
export const controllerOf = (object: Manifest): Json | undefined =>
  (object.metadata["ownerReferences"] as Json[] | undefined)?.find((o) => o.controller);

const refOf = ({ singular, namespaced }: Kind, { metadata: { namespace, name } }: Manifest): Ref =>
  namespaced ? `${namespace}/${singular}/${name}` : `${singular}/${name}`;

/** What others need comes first. */
const rank = (o: Manifest): number => {
  const at = ["CustomResourceDefinition", "Namespace", "Node"].indexOf(o.kind);
  return at < 0 ? 3 : at;
};
const identity = (o: Manifest): string => `${o.apiVersion}/${o.kind}/${keyOf(o)}/${uidOf(o)}`;

export class Store {
  readonly kinds = new Kinds();
  revision = 0;
  /** Seconds since `START`; the cluster sets it. */
  now: number;
  past = new Past([], 0);
  readonly random: Random;
  private readonly tables = new Map<string, Map<string, Map<string, Manifest>>>();
  /** By the uid of the owner. */
  private readonly dependents = new Map<string, Map<string, Manifest>>();
  private changes: Change[] = [];
  private readonly deleted = new Map<Ref, number>();
  private readonly listeners = new Set<(change: Change) => void>();
  private pending: Change[] | null = null;

  private replacing = false;

  constructor(
    random: Random,
    private readonly start = 0,
  ) {
    this.random = random;
    this.now = start;
  }
  /** Seconds since the cluster was made. */
  get uptime(): number {
    return this.now - this.start;
  }

  /**
   * Another database: afterwards there is what `objects` says, and nothing else. The revisions go on
   * from where they are, `bump` higher.
   */
  replace(objects: readonly Manifest[], bump = 0): void {
    if (bump > 0) {
      this.revision += bump;
      this.changes = [];
    }
    const wanted = new Set(objects.map(identity));
    const mine = this.kinds.all().flatMap((k) => this.list(k.singular));
    this.replacing = true;
    try {
      for (const o of mine.toSorted((a, b) => rank(b) - rank(a)))
        if (!wanted.has(identity(o))) this.remove(o);
      for (const o of objects.toSorted((a, b) => rank(a) - rank(b))) {
        const next = { ...o, metadata: { ...o.metadata } };
        const kind = this.kindOf(next);
        const old = this.get(kind.singular, next.metadata.namespace, next.metadata.name);
        if (!old) this.commit("ADDED", kind, next);
        else {
          next.metadata["resourceVersion"] = old.metadata["resourceVersion"];
          if (!equal(next, old)) this.commit("MODIFIED", kind, next, old);
        }
      }
    } finally {
      this.replacing = false;
    }
  }

  get(kind: string, namespace: string | undefined, name: string): Manifest | undefined {
    return this.tables
      .get(kind)
      ?.get(namespace ?? "")
      ?.get(name);
  }
  at(kind: string, key: string): Manifest | undefined {
    return this.get(kind, ...splitKey(key));
  }

  list(kind: string, namespace?: string): Manifest[] {
    const table = this.tables.get(kind);
    if (!table) return [];
    if (namespace !== undefined) return [...(table.get(namespace)?.values() ?? [])];
    return [...table.values()].flatMap((names) => [...names.values()]);
  }

  /** Objects with an ownerReference to `uid`. */
  owned(uid: string, kind?: string): Manifest[] {
    const all = [...(this.dependents.get(uid)?.values() ?? [])];
    return kind ? all.filter((o) => o.kind.toLowerCase() === kind) : all;
  }

  kindOf(object: Manifest): Kind {
    const kind = this.kinds.of(object);
    if (!kind)
      throw new Error(`no matches for kind "${object.kind}" in version "${object.apiVersion}"`);
    return kind;
  }

  refOf(object: Manifest): Ref {
    return refOf(this.kindOf(object), object);
  }

  create(object: Manifest): Manifest {
    const kind = this.kindOf(object);
    const metadata = {
      ...object.metadata,
      uid: object.metadata["uid"] ?? this.random.uid(),
      creationTimestamp: object.metadata["creationTimestamp"] ?? this.born(object),
      ...("spec" in object && { generation: 1 }),
    };
    return this.commit("ADDED", kind, { ...object, metadata });
  }

  private born(object: Manifest): string {
    const { namespace } = object.metadata;
    const owner = controllerOf(object);
    const parent = owner
      ? this.get(owner.kind.toLowerCase(), namespace, owner.name)
      : namespace && this.get("namespace", "", namespace);
    return this.past.date(object, parent || undefined, this.now);
  }

  /** Puts `next` in place of the object of the same name. Nothing happens when nothing changed. */
  update(next: Manifest): Manifest {
    const kind = this.kindOf(next);
    const old = this.get(kind.singular, next.metadata.namespace, next.metadata.name);
    if (!old) return this.create(next);
    const metadata: Manifest["metadata"] = {
      ...next.metadata,
      uid: old.metadata["uid"],
      creationTimestamp: old.metadata["creationTimestamp"],
      resourceVersion: old.metadata["resourceVersion"],
    };
    if (old.metadata["generation"]) metadata["generation"] = old.metadata["generation"];
    const object = { ...next, metadata };
    if (equal(object, old)) return old;
    if (metadata["generation"] && next["spec"] !== old["spec"] && !equal(next["spec"], old["spec"]))
      metadata["generation"] = (metadata["generation"] as number) + 1;
    const finalizers = metadata["finalizers"] as string[] | undefined;
    // Pods wait for their kubelet, namespaces for what is in them.
    const ends =
      metadata["deletionTimestamp"] &&
      !finalizers?.length &&
      // A pod on a node is taken away by its kubelet.
      (kind.singular !== "pod" || !next["spec"]?.nodeName) &&
      kind.singular !== "namespace";
    if (ends) return this.remove(object);
    return this.commit("MODIFIED", kind, object, old);
  }

  /** `update` with a copy that `change` may write to. */
  edit(object: Manifest, change: (draft: Manifest) => void): Manifest {
    const draft = clone(object);
    change(draft);
    return this.update(draft);
  }

  status(object: Manifest, status: Json): Manifest {
    return this.update({ ...object, status });
  }

  /** At once and for good; see `deletion.ts` for what a user's delete does. */
  remove(object: Manifest): Manifest {
    const kind = this.kindOf(object);
    const { namespace, name } = object.metadata;
    const old = this.get(kind.singular, namespace, name);
    if (!old) return object;
    return this.commit("DELETED", kind, { ...object, metadata: { ...object.metadata } }, old);
  }

  private commit(type: Change["type"], kind: Kind, object: Manifest, old?: Manifest): Manifest {
    const revision = ++this.revision;
    object.metadata["resourceVersion"] = String(revision);
    const { namespace = "", name } = object.metadata;
    let table = this.tables.get(kind.singular);
    if (!table) this.tables.set(kind.singular, (table = new Map()));
    let names = table.get(namespace);
    if (!names) table.set(namespace, (names = new Map()));
    const ref = refOf(kind, object);
    for (const o of (old?.metadata["ownerReferences"] as Json[] | undefined) ?? []) {
      const mine = this.dependents.get(o.uid);
      mine?.delete(ref);
      if (mine?.size === 0) this.dependents.delete(o.uid);
    }
    if (type === "DELETED") {
      names.delete(name);
      this.deleted.set(ref, revision);
    } else {
      names.set(name, object);
      this.deleted.delete(ref);
      for (const o of (object.metadata["ownerReferences"] as Json[] | undefined) ?? []) {
        let mine = this.dependents.get(o.uid);
        if (!mine) this.dependents.set(o.uid, (mine = new Map()));
        mine.set(ref, object);
      }
    }
    const change: Change = {
      revision,
      type,
      kind,
      object,
      ...(old && { old }),
      ...(this.replacing && { lost: true }),
    };
    this.changes.push(change);
    if (this.changes.length > 2 * KEPT) this.changes = this.changes.slice(-KEPT);
    this.tell(change);
    return object;
  }

  /** A listener may write; what it writes is told after the change that it got. */
  private tell(change: Change): void {
    if (this.pending) {
      this.pending.push(change);
      return;
    }
    const queue = [change];
    this.pending = queue;
    try {
      for (const next of queue) for (const listener of this.listeners) listener(next);
    } finally {
      this.pending = null;
    }
  }

  listen(listener: (change: Change) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** All changes after `revision`, null when some of them are forgotten. */
  since(revision: number): Change[] | null {
    const first = this.changes[0]?.revision ?? this.revision + 1;
    if (revision + 1 < first) return null;
    return this.changes.slice(revision + 1 - first);
  }

  changed(revision: number): { changed: Manifest[]; gone: Ref[] } {
    const recent = this.since(revision);
    if (!recent)
      return {
        changed: this.kinds.all().flatMap((k) => this.list(k.singular)),
        gone: [...this.deleted].filter(([, at]) => at > revision).map(([ref]) => ref),
      };
    const changed = new Set<Manifest>();
    const gone = new Set<Ref>();
    for (const { object, kind } of recent) {
      const now = this.get(kind.singular, object.metadata.namespace, object.metadata.name);
      if (now) changed.add(now);
      else gone.add(refOf(kind, object));
    }
    return { changed: [...changed], gone: [...gone] };
  }
}
