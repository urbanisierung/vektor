/**
 * The Git of the company, as the repo-server renders it: what is written down is the cluster as it was
 * made, by application, with the helm parameters on top.
 */
import type { Container, Manifest } from "../../api";
import { BASELINE } from "../../baseline";
import { clone, type Json } from "../../util/json";
import { sourceOf } from "./source";

const KINDS = [
  "ConfigMap",
  "Service",
  "PersistentVolumeClaim",
  "Deployment",
  "StatefulSet",
  "DaemonSet",
  "CronJob",
  "Ingress",
];

/** The names under which an application may be written down. */
const names = (app: Manifest): string[] => {
  const source = sourceOf(app);
  const folder = String(source.path ?? "")
    .split("/")
    .pop();
  return [source.helm?.releaseName, app.metadata.name, folder].filter(Boolean) as string[];
};

function written(app: Manifest, namespace: string): Manifest[] {
  const there = BASELINE.filter(
    (m) => m.metadata.namespace === namespace && KINDS.includes(m.kind),
  );
  for (const name of names(app)) {
    const found =
      name === namespace
        ? there
        : there.filter((m) => m.metadata.labels?.["app"] === name || m.metadata.name === name);
    if (found.length > 0) return found;
  }
  return [];
}

/** A workload that nobody wrote down: what runs at first sight is taken as written. */
function captured(c: Container, app: Manifest, namespace: string): Manifest[] {
  for (const name of names(app)) {
    const found = KINDS.flatMap((kind) => {
      const live = c.api.get(`${namespace}/${kind.toLowerCase()}/${name}`);
      if (!live) return [];
      const { apiVersion, metadata, status: _, ...rest } = clone(live);
      const spec = rest["spec"] as Json;
      if (kind === "Service") {
        delete spec.clusterIP;
        delete spec.clusterIPs;
      }
      const labels = metadata.labels && { labels: metadata.labels };
      return [{ ...rest, apiVersion, kind, metadata: { name, namespace, ...labels } } as Manifest];
    });
    if (found.length > 0) return found;
  }
  return [];
}

/** `helm.parameters` of the chart: `image.tag` and `replicaCount`. */
function templated(objects: Manifest[], parameters: Json[]): Manifest[] {
  for (const { name, value } of parameters)
    for (const object of objects) {
      const spec = object["spec"];
      if (!spec?.template) continue;
      if (name === "replicaCount" && object.kind !== "DaemonSet") spec.replicas = Number(value);
      if (name === "image.tag") {
        const [first] = spec.template.spec.containers;
        first.image = `${first.image.replace(/:[^/:]*$/, "")}:${value}`;
      }
    }
  return objects;
}

/** The manifests of an application. `memory` keeps what was taken from the live objects. */
export function render(c: Container, app: Manifest, memory: Map<string, Manifest[]>): Manifest[] {
  const namespace = app["spec"].destination?.namespace ?? "default";
  let base = written(app, namespace);
  if (base.length === 0) {
    const key = `${app.metadata["uid"]} ${JSON.stringify([namespace, names(app)])}`;
    base = memory.get(key) ?? captured(c, app, namespace);
    if (base.length > 0) memory.set(key, base);
  }
  return templated(clone(base), sourceOf(app).helm?.parameters ?? []);
}
