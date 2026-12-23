/** What an Application says about its source, and the commit that this stands for. */
import type { Manifest } from "../../api";
import type { Json } from "../../util/json";
import { hash } from "../../util/random";

export const sourceOf = (app: Manifest): Json =>
  app["spec"]?.source ?? app["spec"]?.sources?.[0] ?? {};

/** Where the company keeps what is written down. */
export const GIT = "https://git.hyperloaf.example/";

/** 40 hex digits, the same for the same repository and branch; a commit stands for itself. */
export function revisionOf(source: Json): string {
  const target = String(source.targetRevision ?? "HEAD");
  if (/^[0-9a-f]{40}$/.test(target)) return target;
  return [1, 2, 3, 4, 5]
    .map((n) => hash(`${n}${source.repoURL}@${target}`).toString(16).padStart(8, "0"))
    .join("");
}

export const TRACKING = "argocd.argoproj.io/tracking-id";

const groupOf = (o: Manifest): string =>
  o.apiVersion.includes("/") ? o.apiVersion.split("/")[0]! : "";

/** "mailer:apps/Deployment:console/mailer" */
export const trackingId = (app: string, o: Manifest): string =>
  `${app}:${groupOf(o)}/${o.kind}:${o.metadata.namespace ?? ""}/${o.metadata.name}`;

export const refOf = (o: Manifest): string =>
  `${o.metadata.namespace ? `${o.metadata.namespace}/` : ""}${o.kind.toLowerCase()}/${o.metadata.name}`;
