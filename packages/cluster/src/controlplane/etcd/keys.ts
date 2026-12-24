/** Under which keys the API server keeps its objects in etcd, and how they look there. */
import type { Manifest } from "../../api";
import type { Kind } from "../../store/kinds";
import type { Store } from "../../store/store";
import type { Json } from "../../util/json";

const OWN: Record<string, string> = {
  node: "minions",
  service: "services/specs",
  endpoints: "services/endpoints",
  ingress: "ingress",
  customresourcedefinition: "apiextensions.k8s.io/customresourcedefinitions",
  apiservice: "apiregistration.k8s.io/apiservices",
};

export function keyOf(kind: Kind, { metadata: { namespace, name } }: Manifest): string {
  const place = kind.custom ? `${kind.group}/${kind.plural}` : (OWN[kind.singular] ?? kind.plural);
  return ["/registry", place, ...(kind.namespaced ? [namespace] : []), name].join("/");
}

export interface Pair {
  key: string;
  kind: Kind;
  object: Manifest;
}

/** In the order of the keys. */
export const pairs = (store: Store, wanted: (key: string) => boolean): Pair[] =>
  store.kinds
    .all()
    .flatMap((kind) =>
      store.list(kind.singular).map((object) => ({ key: keyOf(kind, object), kind, object })),
    )
    .filter(({ key }) => wanted(key))
    .toSorted((a, b) => (a.key < b.key ? -1 : 1));

function* strings(value: Json, secret: boolean): Generator<string> {
  if (typeof value === "string") yield secret ? plain(value) : value;
  else if (Array.isArray(value)) for (const v of value) yield* strings(v, secret);
  else if (value && typeof value === "object")
    for (const [key, v] of Object.entries(value)) {
      yield key;
      yield* strings(v, secret);
    }
}
function plain(text: string): string {
  try {
    return atob(text);
  } catch {
    return text;
  }
}

/** Protobuf for what Kubernetes brings along, JSON for the others. A Secret is readable, too. */
export function valueOf({ kind, object }: Pair): string {
  if (kind.custom) return JSON.stringify(object);
  const { apiVersion, kind: name, data, ...rest } = object;
  const parts = [...strings(rest, false), ...strings(data ?? {}, name === "Secret")];
  return `k8s\u0000\n\u000c\n\u0002${apiVersion}\u0012\u0009${name}\u0012${parts.join("\u0012\u0008")}\u001a\u0000"\u0000`;
}
