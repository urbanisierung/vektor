/**
 * Server-side apply and `metadata.managedFields`: who has said what. Only writes through the API
 * are recorded, and updates only for objects that are already recorded, as the real server does.
 */
import type { Manifest } from "../api";
import { mergePatch, strategicPatch } from "../patch/merge";
import { clone, equal, type Json } from "../util/json";
import { StatusError } from "./errors";
import { add, drop, type Fields, fieldsOf, format, has, paths, removeAt, valueAt } from "./fields";

export interface Entry {
  manager: string;
  operation: "Apply" | "Update";
  apiVersion: string;
  time: string;
  fieldsType: "FieldsV1";
  fieldsV1: Fields;
  subresource?: string;
}

export interface Writer {
  manager: string;
  time: string;
  /** Built-in kinds: lists merge by key. */
  typed: boolean;
  subresource?: string;
}

const entries = (object: Manifest | undefined): Entry[] =>
  clone((object?.metadata["managedFields"] as Entry[] | undefined) ?? []);

const entry = (
  operation: Entry["operation"],
  { manager, time, subresource }: Writer,
  apiVersion: string,
  fieldsV1: Fields,
): Entry => ({
  manager,
  operation,
  apiVersion,
  time,
  fieldsType: "FieldsV1",
  fieldsV1,
  ...(subresource && { subresource }),
});

function withEntries(object: Manifest, all: Entry[]): Manifest {
  const kept = all.filter((e) => Object.keys(e.fieldsV1).length);
  const { managedFields: _, ...metadata } = object.metadata;
  return {
    ...object,
    metadata: { ...metadata, ...(kept.length && { managedFields: kept }) },
  };
}

const same = (a: Entry, operation: string, { manager, subresource }: Writer): boolean =>
  a.operation === operation && a.manager === manager && a.subresource === subresource;

/** What a create or an update changes belongs to its writer. */
export function record(made: Manifest, old: Manifest | undefined, writer: Writer): Manifest {
  if (old && !old.metadata["managedFields"]) return withEntries(made, []);
  const all = entries(old);
  const after = fieldsOf(made, writer.typed);
  const before = old ? fieldsOf(old, writer.typed) : {};
  const changed = paths(after).filter(
    (p) => !old || !has(before, p) || !equal(valueAt(old, p), valueAt(made, p)),
  );
  const gone = paths(before).filter((p) => !has(after, p));
  if (!changed.length && !gone.length) return withEntries(made, all);
  let mine = all.find((e) => same(e, "Update", writer));
  for (const e of all) if (e !== mine) for (const p of [...changed, ...gone]) drop(e.fieldsV1, p);
  if (!mine) all.push((mine = entry("Update", writer, made.apiVersion, {})));
  else Object.assign(mine, { time: writer.time, apiVersion: made.apiVersion });
  for (const p of gone) drop(mine.fieldsV1, p);
  for (const p of changed) add(mine.fieldsV1, p);
  return withEntries(made, all);
}

const printed = (e: Entry): string =>
  `"${e.manager}"${e.subresource ? ` with subresource "${e.subresource}"` : ""}${e.operation === "Update" ? ` using ${e.apiVersion}` : ""}`;

function conflictError(found: { who: string; field: string }[]): StatusError {
  const [first] = found;
  let text = `conflict with ${first!.who}: ${first!.field}`;
  if (found.length > 1) {
    const by = Map.groupBy(found, (f) => f.who);
    text = [...by]
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([who, all]) => `conflicts with ${who}:\n${all.map((f) => `- ${f.field}`).join("\n")}`)
      .join("\n");
  }
  return new StatusError(
    409,
    "Conflict",
    `Apply failed with ${found.length} conflict${found.length > 1 ? "s" : ""}: ${text}`,
    {
      causes: found.map((f) => ({
        reason: "FieldManagerConflict",
        message: `conflict with ${f.who}`,
        field: f.field,
      })),
    },
  );
}

/** The object after `config` has been applied to `live`. */
export function applied(
  live: Manifest | undefined,
  config: Manifest,
  writer: Writer,
  force: boolean,
): Manifest {
  const said = fieldsOf(config, writer.typed);
  const own = (): Entry => entry("Apply", writer, config.apiVersion, said);
  if (!live) return withEntries(config, [own()]);
  let all = entries(live);
  // Nobody has been recorded yet: what is there is somebody's.
  if (!all.length) {
    const before = { ...writer, manager: "before-first-apply" };
    all = [entry("Update", before, live.apiVersion, fieldsOf(live, writer.typed))];
  }
  const mine = all.find((e) => same(e, "Apply", writer));
  const others = all.filter((e) => e !== mine);

  const changes = paths(said).filter(
    (p) => p.at(-1) !== "." && !equal(valueAt(live, p), valueAt(config, p)),
  );
  const conflicts = changes.flatMap((p) =>
    others.filter((e) => has(e.fieldsV1, p)).map((e) => ({ e, p })),
  );
  if (conflicts.length && !force)
    throw conflictError(conflicts.map(({ e, p }) => ({ who: printed(e), field: format(p) })));
  for (const { e, p } of conflicts) drop(e.fieldsV1, p);

  const next: Manifest = writer.typed
    ? strategicPatch(clone(live), clone(config))
    : mergePatch(clone(live), config);
  // What this manager said before and no longer says goes, unless somebody else holds it.
  const given = mine ? paths(mine.fieldsV1).filter((p) => !has(said, p)) : [];
  const held = (p: string[]): boolean => others.some((e) => has(e.fieldsV1, p));
  // Items as a whole last, the deepest first.
  for (const p of given.toSorted((a, b) => Number(a.at(-1) === ".") - Number(b.at(-1) === "."))) {
    const item = p.at(-1) === "." ? p.slice(0, -1) : p;
    if (!held(item)) removeAt(next as Json, p);
  }
  return withEntries(next, [own(), ...others]);
}
