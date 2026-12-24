/** Writes as the API server does them: defaults, admission, validation. Without RBAC. */
import type { Manifest } from "../api";
import { schemaOf } from "../discovery/schemas";
import { schemaCauses } from "./schema";
import { type DeleteOptions, remove } from "../store/deletion";
import type { Kind } from "../store/kinds";
import { type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { admit, admitDelete, admitQuota } from "./admission";
import { complete } from "./complete";
import { alreadyExists, badRequest, conflict, invalid, notFound, StatusError } from "./errors";
import { validate } from "./validate";
import type { Dial } from "./callout";
import { type Admission, webhooks } from "./webhooks";

export interface WriteOptions {
  dryRun?: boolean;
  /** "status": only that part is written. */
  subresource?: string | undefined;
  /** The last word on the object before it is stored: who has said what. */
  managed?: ((made: Manifest, old?: Manifest) => Manifest) | undefined;
}

export class Objects {
  readonly store: Store;
  /** To the webhooks; without it none is called. */
  dial: Dial | undefined;
  /** Who is asking, for the webhooks, and what they said in passing. */
  user = "system:apiserver";
  warnings: string[] = [];
  constructor(store: Store) {
    this.store = store;
  }

  read(kind: Kind, namespace: string | undefined, name: string): Manifest {
    const found = this.store.get(kind.singular, namespace, name);
    if (!found) throw notFound(kind, name);
    return found;
  }

  create(object: Manifest, { dryRun = false, managed }: WriteOptions = {}): Manifest {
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
    const fresh = complete(store, { ...object, metadata });
    // What the status subresource is for does not come in by the front door.
    if (kind.custom && kind.subresources.includes("status")) delete fresh["status"];
    let made = this.admission(kind, "CREATE", fresh, { dryRun });
    if (managed) made = managed(made);
    if (dryRun)
      return {
        ...made,
        metadata: { ...made.metadata, uid: store.random.uid(), creationTimestamp: iso(store.now) },
      };
    return store.create(made);
  }

  /** With the `resourceVersion` in `object` the write fails when somebody was faster. */
  replace(object: Manifest, { dryRun = false, subresource, managed }: WriteOptions = {}): Manifest {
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
    if (subresource === "status") {
      const next = this.hooked(
        kind,
        "UPDATE",
        { ...old, status: object["status"] },
        {
          old,
          dryRun,
          subresource,
        },
      );
      return dryRun ? next : store.status(old, next["status"]);
    }
    // Only /finalize changes what a namespace waits for.
    if (kind.singular === "namespace") object = { ...object, spec: old["spec"] };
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
    if (kind.custom && kind.subresources.includes("status") && old["status"] === undefined)
      delete made["status"];
    let next = this.admission(kind, "UPDATE", made, { old, dryRun, subresource });
    if (managed) next = managed(next, old);
    return dryRun ? next : store.update(next);
  }

  delete(kind: Kind, object: Manifest, options: DeleteOptions & WriteOptions = {}): void {
    const { dryRun = false } = options;
    admitDelete(kind, object);
    for (const phase of ["Mutating", "Validating"] as const)
      this.call(phase, { kind, operation: "DELETE", old: object, dryRun, user: this.user });
    if (!dryRun) remove(this.store, object, options);
  }

  /** Admission and validation in the order of the real API server. */
  private admission(
    kind: Kind,
    operation: Admission["operation"],
    made: Manifest,
    { old, dryRun, subresource }: WriteOptions & { old?: Manifest },
  ): Manifest {
    const { store } = this;
    admit(store, kind, made, old);
    const asked = { kind, operation, old, subresource, dryRun: !!dryRun, user: this.user };
    const next = this.call("Mutating", { ...asked, object: made }) ?? made;
    this.check(kind, next, old);
    this.call("Validating", { ...asked, object: next });
    admitQuota(store, kind, next, old);
    return next;
  }

  private hooked(
    kind: Kind,
    operation: Admission["operation"],
    object: Manifest,
    { old, dryRun, subresource }: WriteOptions & { old: Manifest },
  ): Manifest {
    const asked = { kind, operation, old, subresource, dryRun: !!dryRun, user: this.user };
    const next = this.call("Mutating", { ...asked, object }) ?? object;
    this.call("Validating", { ...asked, object: next });
    return next;
  }

  private call(phase: "Mutating" | "Validating", admission: Admission): Manifest | undefined {
    const { store, dial, warnings } = this;
    return dial ? webhooks({ store, dial, warnings }, phase, admission) : admission.object;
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
      if (kind.custom) {
        const version = { ...kind, version: object.apiVersion.split("/")[1]! };
        const schema = schemaOf(this.store, version)?.[1];
        causes.push(...schemaCauses({ ...object, metadata: {} }, schema, "", old));
      }
    } catch {
      // A wrong shape deep inside: the real server fails while it decodes.
      throw badRequest(
        `${kind.kind} in version "${kind.version}" cannot be handled as a ${kind.kind}: json: cannot unmarshal`,
      );
    }
    if (causes.length) throw invalid(kind, object.metadata.name, causes);
  }
}
