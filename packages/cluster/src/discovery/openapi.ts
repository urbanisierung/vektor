/**
 * The least of OpenAPI that lets `kubectl apply` and `create` work without flags: which kinds take
 * `fieldValidation`, and schemas without fields. `kubectl explain` will want the fields.
 */
import { apiVersion, type Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { groupVersions } from "./discovery";

const pathOf = (gv: string): string => (gv.includes("/") ? `apis/${gv}` : `api/${gv}`);
const gvk = ({ group, version, kind }: Kind): Json => ({ group, version, kind });
const PARAMETERS = ["dryRun", "fieldManager", "fieldValidation", "force"].map((name) => ({
  name,
  in: "query",
  schema: { type: "string", uniqueItems: true },
}));

function paths(gv: string, kinds: Kind[]): Json {
  return Object.fromEntries(
    kinds.map((k) => [
      `/${pathOf(gv)}/${k.namespaced ? "namespaces/{namespace}/" : ""}${k.plural}/{name}`,
      {
        patch: {
          operationId: `patch${k.kind}`,
          parameters: PARAMETERS,
          responses: { 200: { description: "OK" } },
          "x-kubernetes-action": "patch",
          "x-kubernetes-group-version-kind": gvk(k),
        },
      },
    ]),
  );
}

/** Null for a path that there is not. */
export function openapi(store: Store, path: string): Json | null {
  const info = { title: "Kubernetes", version: "v1.38.0" };
  if (path === "/openapi/v3")
    return {
      paths: Object.fromEntries(
        groupVersions(store).map((gv) => [
          pathOf(gv),
          { serverRelativeURL: `/openapi/v3/${pathOf(gv)}?hash=${store.kinds.generation}` },
        ]),
      ),
    };
  if (path === "/openapi/v2") return { swagger: "2.0", info, paths: {}, definitions: {} };
  const gv = /^\/openapi\/v3\/apis?\/(.+)$/.exec(path)?.[1];
  const kinds = store.kinds.all().filter((k) => apiVersion(k) === gv);
  if (!gv || kinds.length === 0) return null;
  return {
    openapi: "3.0.0",
    info,
    paths: paths(gv, kinds),
    components: {
      schemas: Object.fromEntries(
        kinds.map((k) => [
          `io.k8s.${k.group || "core"}.${k.version}.${k.kind}`,
          {
            type: "object",
            "x-kubernetes-preserve-unknown-fields": true,
            "x-kubernetes-group-version-kind": [gvk(k)],
          },
        ]),
      ),
    },
  };
}
