/** `Accept: application/json;as=Table`: what `kubectl get` prints. */
import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Json } from "../util/json";

const partial = (o: Manifest): Json => ({
  kind: "PartialObjectMetadata",
  apiVersion: "meta.k8s.io/v1",
  metadata: o.metadata,
});

export function table(
  kind: Kind,
  objects: readonly Manifest[],
  now: number,
  /** "Object", "Metadata" or "None". */
  include: string,
  metadata: Json,
  withColumns = true,
): Json {
  return {
    kind: "Table",
    apiVersion: "meta.k8s.io/v1",
    metadata,
    columnDefinitions: withColumns
      ? kind.columns.map(({ name, type, priority }) => ({
          name,
          type,
          format: name === "Name" ? "name" : "",
          description: "",
          priority,
        }))
      : null,
    rows: objects.map((o) => ({
      cells: kind.columns.map((c) => c.cell(o, now)),
      object: include === "Object" ? o : include === "None" ? null : partial(o),
    })),
  };
}

export const partialList = (objects: readonly Manifest[], metadata: Json): Json => ({
  kind: "PartialObjectMetadataList",
  apiVersion: "meta.k8s.io/v1",
  metadata,
  items: objects.map(partial),
});
export { partial };
