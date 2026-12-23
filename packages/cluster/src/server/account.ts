/** `Container.api`: the API as an operator uses it, with the rights of its service account. */
import type { Cluster, Manifest, Ref } from "../api";
import { mergePatch } from "../patch";
import { accountUser, authorize } from "../rbac/authorize";
import type { Kind } from "../store/kinds";
import type { Json } from "../util/json";
import { clone, equal } from "../util/json";
import { notFound, StatusError } from "./errors";
import type { Objects } from "./objects";

export interface Target {
  kind: Kind;
  namespace: string | undefined;
  name: string;
}

/** "console/deployment/console-backend" or "node/node-1". Throws for a kind that there is not. */
export function parseRef(objects: Objects, ref: Ref): Target {
  const parts = ref.split("/");
  const name = parts.pop() ?? "";
  const kind = kindNamed(objects, parts.pop() ?? "");
  return { kind, name, namespace: parts[0] };
}

function kindNamed(objects: Objects, name: string): Kind {
  const kind = objects.store.kinds.named(name);
  if (!kind)
    throw new StatusError(404, "NotFound", "the server could not find the requested resource", {});
  return kind;
}

type Api = Pick<Cluster, "get" | "list" | "apply" | "patch" | "delete">;

export function accountApi(objects: Objects, namespace: string, account: string): Api {
  const { store } = objects;
  const user = accountUser(namespace, account);
  const may = (verb: string, kind: Kind, at = "", name?: string): void =>
    authorize(store, user, { verb, group: kind.group, resource: kind.plural, namespace: at, name });
  return {
    get(ref) {
      const { kind, namespace: at, name } = parseRef(objects, ref);
      may("get", kind, at, name);
      return store.get(kind.singular, at, name);
    },
    list(singular, at) {
      const kind = kindNamed(objects, singular);
      may("list", kind, at);
      return store.list(kind.singular, at);
    },
    apply(manifest) {
      const kind = store.kindOf(manifest);
      const { namespace: at, name } = manifest.metadata;
      if (store.get(kind.singular, at, name)) {
        may("update", kind, at, name);
        objects.replace(manifest);
      } else {
        may("create", kind, at, name);
        objects.create(manifest);
      }
    },
    patch(ref, merge: Json) {
      const { kind, namespace: at, name } = parseRef(objects, ref);
      may("patch", kind, at, name);
      const old = store.get(kind.singular, at, name);
      if (!old) throw notFound(kind, name);
      const next: Manifest = mergePatch(clone(old), merge);
      // Only the status: that goes to /status, which webhooks of the object do not see.
      const only = Object.keys(merge).join() === "status" && kind.subresources.includes("status");
      objects.replace(next, only ? { subresource: "status" } : {});
      // Operators write what they have seen, in the same breath.
      const status = next["status"];
      const now = store.get(kind.singular, at, name);
      if (now && merge.status && !equal(now["status"], status)) store.status(now, status);
    },
    delete(ref) {
      const { kind, namespace: at, name } = parseRef(objects, ref);
      may("delete", kind, at, name);
      objects.delete(kind, objects.read(kind, at, name));
    },
  };
}
