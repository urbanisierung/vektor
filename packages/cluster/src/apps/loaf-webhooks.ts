/** What the loaf-operator says when the API server asks before a Loaf is written. */
import type { Container, Manifest, Reply } from "../api";
import type { Json } from "../util/json";
import { answer } from "./lib";

/** Engines that a plan pays for. */
const MOST: Record<string, number> = { crumb: 1, sourdough: 3, baguette: 9, "baguette-royale": 9 };
const ALLOW = "hyperloaf.example/allow-scale-down";

function refusal({ operation, object, oldObject: old }: Json): string | undefined {
  const { engines = 1, plan } = object.spec ?? {};
  const before = operation === "UPDATE" ? (old.spec ?? {}) : undefined;
  if (
    before &&
    (before.engines ?? 1) - engines > 1 &&
    object.metadata.annotations?.[ALLOW] !== "true"
  )
    return `engines may not go down by more than 1 at once (was ${before.engines ?? 1}, wants ${engines}); annotate the Loaf with ${ALLOW}=true if you mean it`;
  // What is wrong already does not stop other changes.
  if (before && before.engines === object.spec?.engines && before.plan === plan) return undefined;
  const most = MOST[plan];
  return most !== undefined && engines > most
    ? `plan "${plan}" allows at most ${most} engine${most > 1 ? "s" : ""}, not ${engines}`
    : undefined;
}

function mutation(c: Container, { operation, object }: Json): object[] {
  if (operation !== "CREATE" || (object as Manifest)["spec"]?.version !== undefined) return [];
  const version = c.file("/etc/loaf/DEFAULT_VERSION") ?? "3.4.1";
  return [{ op: "add", path: "/spec/version", value: version }];
}

/** Between v1, with `engines`, and v1beta1, where they are `slices`. */
function converted({ spec, ...loaf }: Json, to: string): Json {
  const { engines, slices, ...rest } = spec ?? {};
  const count = engines ?? slices;
  const name = to.endsWith("/v1") ? "engines" : "slices";
  return {
    ...loaf,
    apiVersion: to,
    ...(spec && { spec: { ...rest, ...(count !== undefined && { [name]: count }) } }),
  };
}

/** Null for a path that is none of the webhooks. */
export function admission(c: Container, path: string, body: string): Reply | null {
  if (path.startsWith("/convert")) {
    const { uid, desiredAPIVersion, objects } = JSON.parse(body).request;
    return answer({
      kind: "ConversionReview",
      apiVersion: "apiextensions.k8s.io/v1",
      response: {
        uid,
        result: { status: "Success" },
        convertedObjects: objects.map((o: Json) => converted(o, desiredAPIVersion)),
      },
    });
  }
  const validating = path.startsWith("/validate");
  if (!validating && !path.startsWith("/mutate")) return null;
  const { request } = JSON.parse(body);
  const why = validating ? refusal(request) : undefined;
  const patch = validating ? [] : mutation(c, request);
  return answer({
    kind: "AdmissionReview",
    apiVersion: "admission.k8s.io/v1",
    response: {
      uid: request.uid,
      allowed: why === undefined,
      ...(why !== undefined && { status: { message: why, code: 403, reason: "Forbidden" } }),
      ...(patch.length && { patchType: "JSONPatch", patch: btoa(JSON.stringify(patch)) }),
    },
  });
}
