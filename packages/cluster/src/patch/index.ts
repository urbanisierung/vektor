import type { Manifest } from "../api";
import { badRequest, StatusError } from "../server/errors";
import { clone, type Json } from "../util/json";
import { jsonPatch } from "./json";
import { mergePatch, strategicPatch } from "./merge";

export { mergePatch } from "./merge";

export const APPLY = "application/apply-patch+yaml";

/** A changed copy. `type` is the content type of the request. */
export function patched(object: Manifest, type: string, patch: Json, custom: boolean): Manifest {
  const copy = clone(object);
  switch (type.split(";")[0]) {
    case "application/json-patch+json":
      try {
        return jsonPatch(copy, patch);
      } catch (error) {
        throw new StatusError(
          422,
          "Invalid",
          `the server rejected our request due to an error in our request: ${(error as Error).message}`,
        );
      }
    case "application/merge-patch+json":
      return mergePatch(copy, patch);
    case "application/strategic-merge-patch+json":
      return strategicPatch(copy, patch);
    // Server-side apply without field ownership: what a manifest no longer says stays.
    case APPLY:
      return custom ? mergePatch(copy, patch) : strategicPatch(copy, patch);
    default:
      throw badRequest(
        `the body of the request was in an unknown format - accepted media types include: application/json-patch+json, application/merge-patch+json, application/strategic-merge-patch+json, ${APPLY}`,
      );
  }
}
