/** The `.status` of an Application, from what the controller has found. */
import type { Container, Manifest } from "../../api";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { healthOf, worst } from "./health";
import { revisionOf, sourceOf } from "./source";
import type { Resource } from "./sync";

export class Refused {
  readonly type: string;
  readonly message: string;
  constructor(type: string, message: string) {
    this.type = type;
    this.message = message;
  }
}

export interface Found {
  resources: Resource[];
  refused?: Refused;
}
function described({ wanted, live, inSync }: Resource): Json {
  const object = (wanted ?? live)!;
  const [group, version] = object.apiVersion.includes("/")
    ? object.apiVersion.split("/")
    : ["", object.apiVersion];
  const health = live ? healthOf(live) : { status: "Missing" as const };
  return {
    ...(group && { group }),
    version,
    kind: object.kind,
    namespace: object.metadata.namespace,
    name: object.metadata.name,
    status: inSync ? "Synced" : "OutOfSync",
    ...(health && { health }),
    ...(!wanted && { requiresPruning: true }),
  };
}

export function statusOf(c: Container, app: Manifest, found: Found, operationState: Json): Json {
  const old = app["status"] ?? {};
  const source = sourceOf(app);
  const resources = found.resources.map(described);
  const sync = found.refused
    ? "Unknown"
    : found.resources.every((r) => r.inSync)
      ? "Synced"
      : "OutOfSync";
  const health = found.refused
    ? (old.health?.status ?? "Unknown")
    : worst(resources.flatMap((r) => (r.health ? [r.health.status] : [])));
  const failed =
    operationState?.phase === "Failed" && sync !== "Synced" && app["spec"].syncPolicy?.automated;
  const problem =
    found.refused ??
    (failed
      ? {
          type: "SyncError",
          message: `Failed last sync attempt to [${operationState.syncResult.revision}]: ${operationState.message} (retried 5 times).`,
        }
      : undefined);
  const before = old.conditions?.find((x: Json) => x.message === problem?.message);
  return {
    sync: {
      status: sync,
      revision: revisionOf(source),
      comparedTo: { source, destination: app["spec"].destination },
    },
    health: { status: health },
    resources: found.refused ? (old.resources ?? []) : resources,
    ...(operationState && { operationState }),
    ...(old.history && { history: old.history }),
    ...(problem && {
      conditions: [
        {
          type: problem.type,
          message: problem.message,
          lastTransitionTime: before?.lastTransitionTime ?? iso(c.now),
        },
      ],
    }),
    sourceType: "Helm",
    reconciledAt: old.reconciledAt,
  };
}
