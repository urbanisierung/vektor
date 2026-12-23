/** Writes as the API server does them: defaults, admission, validation. Without RBAC. */
import type { Manifest } from "../api";
import { type DeleteOptions, remove } from "../store/deletion";
import type { Kind } from "../store/kinds";
import { type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { admit, admitDelete } from "./admission";
import { complete } from "./complete";
import { alreadyExists, badRequest, conflict, invalid, notFound, StatusError } from "./errors";
import { validate } from "./validate";

export interface WriteOptions {
  dryRun?: boolean;
  /** "status": only that part is written. */
  subresource?: string | undefined;
}

export class Objects {
  readonly store: Store;
  constructor(store: Store) {
    this.store = store;
  }

  read(kind: Kind, namespace: string | undefined, name: string): Manifest {
    const found = this.store.get(kind.singular, namespace, name);
    if (!found) throw notFound(kind, name);
    return found;
  }

  create(object: Manifest, { dryRun = false }: WriteOptions = {}): Manifest {
    const { store } = this;
    const kind = this.kindOf(object);
    const {
      generateName,
      resourceVersion: _,
      uid: __,
      creationTimestamp: ___,
      ...given
    } = object.metadata;
    const name =
      given.name || (generateName ? `${String(generateName)}${store.random.suffix()}` : "");
    if (!name)
      throw invalid(kind, "", [
        {
          field: "metadata.name",
          message: "Required value: name or generateName is required",
          reason: "FieldValueRequired",
        },
      ]);
    const metadata: Manifest["metadata"] = {
      ...given,
      name,
      ...(generateName !== undefined && { generateName }),
    };
    if (!kind.namespaced) delete metadata.namespace;
    else metadata.namespace ??= "default";
    if (store.get(kind.singular, metadata.namespace, name)) throw alreadyExists(kind, name);
    const made = complete(store, { ...object, metadata });
    admit(store, kind, made);
    this.check(kind, made);
    if (dryRun)
      return {
        ...made,
        metadata: { ...made.metadata, uid: store.random.uid(), creationTimestamp: iso(store.now) },
      };
    return store.create(made);
  }

  /** With the `resourceVersion` in `object` the write fails when somebody was faster. */
  replace(object: Manifest, { dryRun = false, subresource }: WriteOptions = {}): Manifest {
    const { store } = this;
    const kind = this.kindOf(object);
    const { name, namespace } = object.metadata;
    const old = this.read(kind, kind.namespaced ? namespace : undefined, name);
    const { resourceVersion, uid } = object.metadata;
    if (resourceVersion && resourceVersion !== old.metadata["resourceVersion"])
      throw conflict(kind, name);
    if (uid && uid !== uidOf(old))
      throw new StatusError(
        409,
        "Conflict",
        `Operation cannot be fulfilled on ${kind.plural} "${name}": Precondition failed: UID in precondition: ${String(uid)}, UID in object meta: ${uidOf(old)}`,
      );
    if (subresource === "status")
      return dryRun ? { ...old, status: object["status"] } : store.status(old, object["status"]);
    const kept: Json = {};
    for (const field of ["deletionTimestamp", "deletionGracePeriodSeconds"])
      if (old.metadata[field] !== undefined) kept[field] = old.metadata[field];
    const made = complete(
      store,
      {
        ...object,
        metadata: { ...object.metadata, ...kept },
        ...(old["status"] !== undefined &&
          !(kind.custom && !kind.subresources.includes("status")) && { status: old["status"] }),
      },
      old,
    );
    admit(store, kind, made, old);
    this.check(kind, made, old);
    return dryRun ? made : store.update(made);
  }

  delete(kind: Kind, object: Manifest, options: DeleteOptions = {}): void {
    admitDelete(kind, object);
    remove(this.store, object, options);
  }

  private kindOf(object: Manifest): Kind {
    const kind = this.store.kinds.of(object);
    if (!kind)
      throw badRequest(`no kind "${object.kind}" is registered for version "${object.apiVersion}"`);
    return kind;
  }

  private check(kind: Kind, object: Manifest, old?: Manifest): void {
    let causes;
    try {
      causes = validate(object, old);
    } catch {
      // A wrong shape deep inside: the real server fails while it decodes.
      throw badRequest(
        `${kind.kind} in version "${kind.version}" cannot be handled as a ${kind.kind}: json: cannot unmarshal`,
      );
    }
    if (causes.length) throw invalid(kind, object.metadata.name, causes);
  }
}
