/** The schemas of all kinds, as OpenAPI v3 has them. The built-in ones are loaded when first asked. */
import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";

export type Schemas = Record<string, Json>;

let loaded: Schemas | undefined;
let loading: Promise<void> | undefined;

const REF = "#/components/schemas/";
export const META = "io.k8s.apimachinery.pkg.apis.meta.v1.ObjectMeta";

/** Back into the long form of OpenAPI; `d`, `p` and `r` are short in the data file. */
function long(node: Json): Json {
  const { d, p, r, items, additionalProperties, gvk, ...rest } = node;
  return {
    ...(d !== undefined && { description: d }),
    ...(r && { allOf: [{ $ref: REF + r }] }),
    ...(p && {
      properties: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, long(v as Json)])),
    }),
    ...(items && { items: long(items) }),
    ...(additionalProperties && { additionalProperties: long(additionalProperties) }),
    ...(gvk && {
      "x-kubernetes-group-version-kind": [{ group: gvk[0], version: gvk[1], kind: gvk[2] }],
    }),
    ...rest,
  };
}

async function unpack(): Promise<void> {
  const { default: data } = await import("./schemas.data");
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const short: Schemas = await new Response(stream).json();
  loaded = Object.fromEntries(Object.entries(short).map(([name, s]) => [name, long(s)]));
}

export const loadSchemas = (): Promise<void> => (loading ??= unpack());

/** Undefined before `loadSchemas`. */
export const builtinSchemas = (): Schemas | undefined => loaded;

export const nameOf = ({ group, version, kind }: Kind): string =>
  `io.k8s.${group || "core"}.${version}.${kind}`;

/** Name and schema of a kind; a custom one has that of its CustomResourceDefinition. */
export function schemaOf(store: Store, kind: Kind): [name: string, schema: Json] | undefined {
  const gvk = { group: kind.group, version: kind.version, kind: kind.kind };
  if (!kind.custom)
    return Object.entries(loaded ?? {}).find(([, s]) =>
      s["x-kubernetes-group-version-kind"]?.some(
        (x: Json) => x.group === gvk.group && x.version === gvk.version && x.kind === gvk.kind,
      ),
    );
  const crd = store
    .list("customresourcedefinition")
    .find((c: Manifest) => c["spec"].group === kind.group && c["spec"].names.kind === kind.kind);
  const version = crd?.["spec"].versions.find((v: Json) => v.name === kind.version);
  const own: Json = version?.schema?.openAPIV3Schema;
  const meta = loaded?.[META];
  return [
    nameOf(kind),
    {
      ...(own ?? { type: "object", "x-kubernetes-preserve-unknown-fields": true }),
      properties: {
        apiVersion: { type: "string" },
        kind: { type: "string" },
        ...(meta && { metadata: { allOf: [{ $ref: REF + META }] } }),
        ...own?.properties,
      },
      "x-kubernetes-group-version-kind": [gvk],
    },
  ];
}

/** The schema that a `$ref`, direct or in `allOf`, points at; else the schema itself. */
export function resolve(schema: Json): Json {
  const ref: string | undefined = schema?.$ref ?? schema?.allOf?.[0]?.$ref;
  return ref ? loaded?.[ref.slice(REF.length)] : schema;
}

/** All schemas that these refer to, by name. */
export function referred(schemas: readonly Json[]): Schemas {
  const found: Schemas = {};
  const walk = (node: Json): void => {
    if (!node || typeof node !== "object") return;
    if (typeof node.$ref === "string") {
      const name = node.$ref.slice(REF.length);
      if (!found[name] && loaded?.[name]) {
        found[name] = loaded[name];
        walk(loaded[name]);
      }
    }
    for (const value of Object.values(node)) walk(value as Json);
  };
  for (const s of schemas) walk(s);
  return found;
}
