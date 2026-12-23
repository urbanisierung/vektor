/** A custom resource in another served version than the one it is stored in. */
import type { Manifest } from "../api";
import { apiVersion, type Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { callout, type Dial } from "./callout";
import { StatusError } from "./errors";

/** All of `objects` as `apiVersion`. With the strategy None only that field changes. */
export function convert(
  { store, dial }: { store: Store; dial: Dial | undefined },
  kind: Kind,
  objects: readonly Manifest[],
  to: string,
): Manifest[] {
  if (!kind.custom || objects.every((o) => o.apiVersion === to)) return [...objects];
  const { conversion } = store.get("customresourcedefinition", "", `${kind.plural}.${kind.group}`)![
    "spec"
  ];
  if (conversion?.strategy !== "Webhook" || !dial)
    return objects.map((o) => ({ ...o, apiVersion: to }));
  const fail = (why: string): never => {
    throw new StatusError(
      500,
      "InternalError",
      `conversion webhook for ${objects[0]!.apiVersion}, Kind=${kind.kind} failed: ${why}`,
    );
  };
  const uid = store.random.uid();
  let reply: Json;
  try {
    reply = callout({ store, dial }, conversion.webhook.clientConfig, 30, {
      kind: "ConversionReview",
      apiVersion: "apiextensions.k8s.io/v1",
      request: { uid, desiredAPIVersion: to, objects },
    })?.response;
  } catch (error) {
    // The same trouble, without the word for an admission webhook in front.
    return fail((error as Error).message.replace(/^failed to call webhook: /, ""));
  }
  if (reply?.result?.status !== "Success")
    return fail(reply?.result?.message ?? "response was absent");
  return reply.convertedObjects;
}

/** The version that is stored. */
export const stored = (kind: Kind): string =>
  apiVersion(kind.storage ? { ...kind, version: kind.storage } : kind);
