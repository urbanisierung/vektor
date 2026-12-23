/** What the server checks of the objects that extend it: definitions and webhooks. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { type Cause, required, show, wrong } from "./errors";
import { ruleCauses } from "./schema";

function unsupported(field: string, value: unknown, supported: readonly string[]): Cause {
  return {
    field,
    message: `Unsupported value: ${show(value)}: supported values: ${supported.map(show).join(", ")}`,
    reason: "FieldValueNotSupported",
  };
}

export function definition(spec: Json, o: Manifest): Cause[] {
  const errors: Cause[] = [];
  if (o.metadata.name !== `${spec.names?.plural}.${spec.group}`)
    errors.push(
      wrong("metadata.name", o.metadata.name, 'must be spec.names.plural+"."+spec.group'),
    );
  const versions: Json[] = spec.versions ?? [];
  if (versions.filter((v) => v.storage).length !== 1)
    errors.push(
      wrong(
        "spec.versions",
        versions.map((v) => v.name),
        "must have exactly one version marked as storage version",
      ),
    );
  for (const [i, v] of versions.entries()) {
    const at = `spec.versions[${i}].schema.openAPIV3Schema`;
    if (!v.schema?.openAPIV3Schema) errors.push(required(at, "schemas are required"));
    else errors.push(...ruleCauses(v.schema.openAPIV3Schema, at));
  }
  return errors;
}

export function hooks(o: Manifest): Cause[] {
  const errors: Cause[] = [];
  for (const [i, hook] of ((o["webhooks"] ?? []) as Json[]).entries()) {
    const at = `webhooks[${i}]`;
    if (!/^[^.]+\.[^.]+\..+/.test(hook.name ?? ""))
      errors.push(
        wrong(
          `${at}.name`,
          hook.name ?? "",
          "should be a domain with at least three segments separated by dots",
        ),
      );
    if (!hook.clientConfig?.service === !hook.clientConfig?.url)
      errors.push(required(`${at}.clientConfig`, "exactly one of url or service is required"));
    if (!["None", "NoneOnDryRun"].includes(hook.sideEffects))
      errors.push(
        hook.sideEffects === undefined
          ? required(`${at}.sideEffects`, "must specify one of None, NoneOnDryRun")
          : unsupported(`${at}.sideEffects`, hook.sideEffects, ["None", "NoneOnDryRun"]),
      );
    if (!hook.admissionReviewVersions?.includes("v1"))
      errors.push(required(`${at}.admissionReviewVersions`, "must specify one of v1, v1beta1"));
    if (!["Fail", "Ignore"].includes(hook.failurePolicy ?? "Fail"))
      errors.push(unsupported(`${at}.failurePolicy`, hook.failurePolicy, ["Fail", "Ignore"]));
    const seconds = hook.timeoutSeconds ?? 10;
    if (!(seconds >= 1 && seconds <= 30))
      errors.push(
        wrong(
          `${at}.timeoutSeconds`,
          seconds,
          "the timeout value must be between 1 and 30 seconds",
        ),
      );
  }
  return errors;
}
