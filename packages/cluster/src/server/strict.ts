/** Field validation: what a manifest says that the schema does not know, in the server's words. */
import type { Manifest } from "../api";
import { resolve, schemaOf } from "../discovery/schemas";
import { APPLY } from "../patch";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { badRequest, StatusError } from "./errors";

/** Paths such as `spec.containers[0].imagee`. They are taken out of `value`: nothing stores them. */
function unknown(value: Json, schema: Json, path: string, custom: boolean): string[] {
  const s = resolve(schema);
  if (!s || value === null || typeof value !== "object") return [];
  if (Array.isArray(value))
    return s.items ? value.flatMap((v, i) => unknown(v, s.items, `${path}[${i}]`, custom)) : [];
  const { properties, additionalProperties } = s;
  // A custom object without properties keeps none, unless it says so. `metadata` is the server's own.
  const open = additionalProperties === true || s["x-kubernetes-preserve-unknown-fields"];
  const empty = custom && s.type === "object" && !open && !path.startsWith("metadata");
  if (!properties && typeof additionalProperties !== "object" && !empty) return [];
  return Object.entries(value).flatMap(([key, v]) => {
    const at = path ? `${path}.${key}` : key;
    const next = properties?.[key] ?? additionalProperties;
    if (next) return typeof next === "object" ? unknown(v as Json, next, at, custom) : [];
    if (open) return [];
    delete (value as Json)[key];
    return [at];
  });
}

export function unknownFields(store: Store, kind: Kind, object: Manifest): string[] {
  const schema = schemaOf(store, kind)?.[1];
  return schema ? unknown(object, schema, "", kind.custom) : [];
}

/** `%v` of Go for what comes out of JSON. */
function goFormat(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(goFormat).join(" ")}]`;
  if (value === null || typeof value !== "object") return String(value ?? "<nil>");
  const keys = Object.keys(value).toSorted();
  return `map[${keys.map((k) => `${k}:${goFormat((value as Json)[k])}`).join(" ")}]`;
}

const decoding = (fields: readonly string[]): string =>
  `strict decoding error: ${fields.map((f) => `unknown field "${f}"`).join(", ")}`;

/** A new object in the body of POST or PUT. */
export const notDecodable = (kind: Kind, fields: readonly string[]): StatusError =>
  badRequest(
    `${kind.kind} in version "${kind.version}" cannot be handled as a ${kind.kind}: ${decoding(fields)}`,
  );

/** A patch that brings them in. */
export function notPatchable(
  kind: Kind,
  object: Manifest,
  type: string,
  patch: Json,
  fields: readonly string[],
): StatusError {
  if (type.startsWith(APPLY)) {
    const { namespace, name } = object.metadata;
    const of = `${namespace ? `${namespace}/` : ""}${name}; ${object.apiVersion}, Kind=${kind.kind}`;
    return new StatusError(
      500,
      "InternalError",
      `failed to create typed patch object (${of}): ${fields.map((f) => `.${f}: field not declared in schema`).join(", ")}`,
    );
  }
  const why = `Invalid value: ${JSON.stringify(goFormat(patch))}: ${decoding(fields)}`;
  return new StatusError(422, "Invalid", ` "" is invalid: patch: ${why}`, {
    causes: [{ reason: "FieldValueInvalid", message: why, field: "patch" }],
  });
}
