/** Custom resources against the `openAPIV3Schema` of their definition: defaults and validation. */
import type { Json } from "../util/json";
import { clone, equal } from "../util/json";
import { compile, type Rule } from "./cel";
import type { Cause } from "./errors";

/** Fills in `default` where a field is missing. Changes `value`. */
export function applyDefaults(value: Json, schema: Json): void {
  if (!schema || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) applyDefaults(item, schema.items);
    return;
  }
  for (const [key, field] of Object.entries((schema.properties ?? {}) as Record<string, Json>)) {
    if (value[key] === undefined && field.default !== undefined) value[key] = clone(field.default);
    applyDefaults(value[key], field);
  }
  if (typeof schema.additionalProperties === "object")
    for (const item of Object.values(value)) applyDefaults(item, schema.additionalProperties);
}

const typeOf = (v: Json): string =>
  v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;

const show = (v: unknown): string => JSON.stringify(v);

const rules = new Map<string, Rule>();
const ruleOf = (text: string, schema: Json): Rule => {
  let rule = rules.get(text);
  if (!rule) rules.set(text, (rule = compile(text, schema)));
  return rule;
};

/** `old`: what was there before, for rules about changes. */
export function schemaCauses(value: Json, schema: Json, path = "", old?: Json): Cause[] {
  if (!schema) return [];
  const got = typeOf(value);
  const name = path || "<nil>";
  const wrong = (why: string, shown: unknown = value, reason?: string): Cause => ({
    field: name,
    message: `Invalid value: ${show(shown)}: ${why}`,
    ...(reason && { reason }),
  });
  const must = (why: string): Cause => wrong(`${name} in body ${why}`);
  if (value === null && schema.nullable) return [];
  const type: string | undefined = schema["x-kubernetes-int-or-string"] ? undefined : schema.type;
  const fits = type === got || (type === "number" && got === "integer");
  if (schema["x-kubernetes-int-or-string"] && got !== "integer" && got !== "string")
    return [wrong(`${name} in body must be of type integer,string: "${got}"`, got)];
  if (type && !fits)
    return [
      wrong(`${name} in body must be of type ${type}: "${got}"`, got, "FieldValueTypeInvalid"),
    ];
  const errors: Cause[] = [];
  if (schema.enum && !schema.enum.some((e: Json) => equal(e, value)))
    errors.push({
      field: name,
      message: `Unsupported value: ${show(value)}: supported values: ${schema.enum.map(show).join(", ")}`,
      reason: "FieldValueNotSupported",
    });
  if (got === "integer" || got === "number") {
    if (schema.minimum !== undefined && value < schema.minimum)
      errors.push(must(`should be greater than or equal to ${schema.minimum}`));
    if (schema.maximum !== undefined && value > schema.maximum)
      errors.push(must(`should be less than or equal to ${schema.maximum}`));
  }
  if (got === "string") {
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      errors.push(must(`should match '${schema.pattern}'`));
    if (schema.minLength !== undefined && value.length < schema.minLength)
      errors.push(must(`should be at least ${schema.minLength} chars long`));
    if (schema.maxLength !== undefined && value.length > schema.maxLength)
      errors.push({
        field: name,
        message: `Too long: may not be more than ${schema.maxLength} bytes`,
        reason: "FieldValueTooLong",
      });
  }
  if (got === "array") {
    if (schema.maxItems !== undefined && value.length > schema.maxItems)
      errors.push({
        field: name,
        message: `Too many: ${value.length}: must have at most ${schema.maxItems} items`,
        reason: "FieldValueTooMany",
      });
    if (schema.minItems !== undefined && value.length < schema.minItems)
      errors.push(must(`should have at least ${schema.minItems} items`));
    for (const [i, item] of (value as Json[]).entries())
      errors.push(...schemaCauses(item, schema.items, `${path}[${i}]`, old?.[i]));
  }
  if (got === "object") {
    const at = (key: string): string => (path ? `${path}.${key}` : key);
    for (const key of (schema.required ?? []) as string[])
      if (value[key] === undefined)
        errors.push({ field: at(key), message: "Required value", reason: "FieldValueRequired" });
    for (const [key, item] of Object.entries(value)) {
      if (!path && key === "metadata") continue;
      const next = schema.properties?.[key] ?? schema.additionalProperties;
      if (typeof next === "object") errors.push(...schemaCauses(item, next, at(key), old?.[key]));
    }
  }
  if (errors.length) return errors;
  for (const { rule, message } of (schema["x-kubernetes-validations"] ?? []) as Json[]) {
    const compiled = ruleOf(rule, schema);
    if (compiled.transition && old === undefined) continue;
    const shown = got === "integer" ? "integer" : got;
    try {
      if (!compiled.test(value, old)) errors.push(wrong(message ?? `failed rule: ${rule}`, shown));
    } catch (error) {
      errors.push(wrong(`${(error as Error).message} evaluating rule: ${rule}`, shown));
    }
  }
  return errors;
}

/** Of the definition itself: rules that the server cannot compile. */
export function ruleCauses(schema: Json, path: string): Cause[] {
  if (!schema || typeof schema !== "object") return [];
  const errors: Cause[] = [];
  for (const [i, { rule }] of ((schema["x-kubernetes-validations"] ?? []) as Json[]).entries())
    try {
      compile(rule, schema);
    } catch (error) {
      errors.push({
        field: `${path}.x-kubernetes-validations[${i}].rule`,
        message: `Invalid value: ${show(rule)}: compilation failed: ${(error as Error).message}`,
      });
    }
  for (const [key, field] of Object.entries((schema.properties ?? {}) as Record<string, Json>))
    errors.push(...ruleCauses(field, `${path}.properties[${key}]`));
  for (const key of ["items", "additionalProperties"])
    errors.push(...ruleCauses(schema[key], `${path}.${key}`));
  return errors;
}
