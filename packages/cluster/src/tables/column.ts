import type { Manifest } from "../api";
import { type Json, jsonPath } from "../util/json";
import { age } from "../util/time";

export type Cell = string | number;

export interface Column {
  name: string;
  type: "string" | "integer";
  /** 0 always, 1 with `-o wide`. */
  priority: number;
  cell(object: Manifest, now: number): Cell;
}

export const col = (
  name: string,
  cell: Column["cell"],
  type: Column["type"] = "string",
): Column => ({
  name,
  type,
  priority: 0,
  cell,
});
export const int = (name: string, cell: Column["cell"]): Column => col(name, cell, "integer");
export const wide = (name: string, cell: Column["cell"]): Column => ({
  ...col(name, cell),
  priority: 1,
});

export const NAME = col("Name", (o) => o.metadata.name);
export const AGE = col("Age", (o, now) => age(o.metadata["creationTimestamp"] as string, now));
export const CREATED = col("Created At", (o) => String(o.metadata["creationTimestamp"]));

export const labels = (map: Record<string, string> | undefined): string =>
  Object.entries(map ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join(",") || "<none>";

/** A LabelSelector as text. */
export function selector(s: Json): string {
  if (!s) return "<none>";
  const parts = Object.entries(s.matchLabels ?? {}).map(([k, v]) => `${k}=${String(v)}`);
  for (const e of s.matchExpressions ?? [])
    parts.push(
      e.operator === "Exists"
        ? e.key
        : e.operator === "DoesNotExist"
          ? `!${e.key}`
          : `${e.key} ${e.operator.toLowerCase()} (${(e.values ?? []).join(",")})`,
    );
  return parts.join(",") || "<none>";
}

/** The three wide columns of everything with a pod template. */
export const TEMPLATE: Column[] = [
  wide("Containers", (o) =>
    containers(o)
      .map((c: Json) => c.name)
      .join(","),
  ),
  wide("Images", (o) =>
    containers(o)
      .map((c: Json) => c.image)
      .join(","),
  ),
];
export const SELECTOR = wide("Selector", (o) => selector(o.spec.selector));
const containers = (o: Manifest): Json[] =>
  (o.spec.jobTemplate ?? o).spec.template.spec.containers ?? [];

/** `additionalPrinterColumns` of a CustomResourceDefinition. */
export function customColumns(columns: Json[] | undefined): Column[] {
  if (!columns?.length) return [NAME, AGE];
  return [
    NAME,
    ...columns.map((c): Column => ({
      name: c.name,
      type: c.type === "integer" ? "integer" : "string",
      priority: c.priority ?? 0,
      cell(o, now) {
        const value = jsonPath(o, c.jsonPath)[0];
        if (value === undefined) return "";
        if (c.type === "date") return age(value, now);
        return typeof value === "object" ? JSON.stringify(value) : value;
      },
    })),
  ];
}
