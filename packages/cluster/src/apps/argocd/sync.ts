/** A sync operation: create, correct and prune, as `argocd-controller`. */
import { ApiError, type Container, type Manifest } from "../../api";
import { record } from "../../server/apply";
import { equal, type Json } from "../../util/json";
import { iso } from "../../util/time";
import { merged } from "./diff";
import { refOf, TRACKING, trackingId } from "./source";

export interface Resource {
  /** What Git says; undefined for what is only left over. */
  wanted: Manifest | undefined;
  live: Manifest | undefined;
  inSync: boolean;
}

export interface Applied {
  resource: Manifest;
  status: "Synced" | "SyncFailed" | "Pruned" | "PruneSkipped";
  message: string;
}

const tracked = (app: string, wanted: Manifest): Manifest => ({
  ...wanted,
  metadata: {
    ...wanted.metadata,
    annotations: { ...wanted.metadata.annotations, [TRACKING]: trackingId(app, wanted) },
  },
});

/** With `managedFields`, so that `--show-managed-fields` tells who did it. */
function write(c: Container, live: Manifest | undefined, next: Manifest): void {
  const writer = { manager: "argocd-controller", time: iso(c.now), typed: true };
  const before = live && {
    ...live,
    metadata: { ...live.metadata, managedFields: live.metadata["managedFields"] ?? [] },
  };
  c.api.apply(record(next, before, writer));
}

const said = (o: Manifest, verb: string): string => {
  const group = o.apiVersion.includes("/") ? `.${o.apiVersion.split("/")[0]}` : "";
  return `${o.kind.toLowerCase()}${group}/${o.metadata.name} ${verb}`;
};

export function apply(
  c: Container,
  app: Manifest,
  resources: readonly Resource[],
  prune: boolean,
): Applied[] {
  return resources.map(({ wanted, live }): Applied => {
    const resource = (wanted ?? live)!;
    try {
      if (!wanted) {
        if (!prune) return { resource, status: "PruneSkipped", message: "ignored (no prune)" };
        c.api.delete(refOf(live!));
        return { resource, status: "Pruned", message: "pruned" };
      }
      const config = tracked(app.metadata.name, wanted);
      if (!live) {
        write(c, undefined, config);
        return { resource, status: "Synced", message: said(wanted, "created") };
      }
      const next = merged(live, config);
      const same = equal(next, live as Json);
      if (!same) write(c, live, next);
      return {
        resource,
        status: "Synced",
        message: said(wanted, same ? "unchanged" : "configured"),
      };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return { resource, status: "SyncFailed", message: error.message };
    }
  });
}
