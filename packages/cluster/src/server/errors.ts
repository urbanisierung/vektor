/** Failures as the API server words them, and the Status object that kubectl gets. */
import { ApiError } from "../api";
import { type Kind, resource } from "../store/kinds";
import type { Json } from "../util/json";

export interface Cause {
  field: string;
  message: string;
  reason?: string;
}

export const show = (value: unknown): string => JSON.stringify(value);
export const wrong = (field: string, value: unknown, why: string): Cause => ({
  field,
  message: `Invalid value: ${show(value)}: ${why}`,
});
export const required = (field: string, why = ""): Cause => ({
  field,
  message: `Required value${why && `: ${why}`}`,
  reason: "FieldValueRequired",
});

export class StatusError extends ApiError {
  readonly details: Json;
  constructor(code: number, reason: string, message: string, details?: Json) {
    super(code, reason, message);
    this.details = details;
  }
}

const details = (kind: Kind, name: string): Json => ({
  name,
  ...(kind.group && { group: kind.group }),
  kind: kind.plural,
});

export const notFound = (kind: Kind, name: string): StatusError =>
  new StatusError(404, "NotFound", `${resource(kind)} "${name}" not found`, details(kind, name));
export const alreadyExists = (kind: Kind, name: string): StatusError =>
  new StatusError(
    409,
    "AlreadyExists",
    `${resource(kind)} "${name}" already exists`,
    details(kind, name),
  );
export const conflict = (kind: Kind, name: string): StatusError =>
  new StatusError(
    409,
    "Conflict",
    `Operation cannot be fulfilled on ${resource(kind)} "${name}": the object has been modified; please apply your changes to the latest version and try again`,
    details(kind, name),
  );
export const forbidden = (kind: Kind, name: string, why: string): StatusError =>
  new StatusError(
    403,
    "Forbidden",
    `${resource(kind)} ${name ? `"${name}" ` : ""}is forbidden: ${why}`,
    details(kind, name),
  );
export const badRequest = (message: string): StatusError =>
  new StatusError(400, "BadRequest", message);

export const patchOptions = (field: string, why: string): StatusError =>
  new StatusError(422, "Invalid", `PatchOptions.meta.k8s.io "" is invalid: ${field}: ${why}`);

export function invalid(kind: Kind, name: string, causes: readonly Cause[]): StatusError {
  const texts = causes.map((c) => `${c.field}: ${c.message}`);
  const text = texts.length === 1 ? texts[0]! : `[${texts.join(", ")}]`;
  return new StatusError(
    422,
    "Invalid",
    `${kind.kind}${kind.group ? `.${kind.group}` : ""} "${name}" is invalid: ${text}`,
    {
      name,
      ...(kind.group && { group: kind.group }),
      kind: kind.kind,
      causes: causes.map((c) => ({ reason: "FieldValueInvalid", ...c })),
    },
  );
}

export function statusOf(error: unknown): { code: number; body: Json } {
  const known = error instanceof ApiError;
  const code = known ? error.code : 500;
  const text = error instanceof Error ? error.message : String(error);
  const more = error instanceof StatusError ? error.details : undefined;
  return {
    code,
    body: {
      kind: "Status",
      apiVersion: "v1",
      metadata: {},
      status: "Failure",
      message: known ? text : `Internal error occurred: ${text}`,
      reason: known ? error.reason : "InternalError",
      ...(more && { details: more }),
      code,
    },
  };
}
