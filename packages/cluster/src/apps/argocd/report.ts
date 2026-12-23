/** What the application controller says: events on the Application, and its log. */
import type { Container, Manifest } from "../../api";
import { hash } from "../../util/random";
import { iso } from "../../util/time";

export function event(
  c: Container,
  app: Manifest,
  reason: string,
  message: string,
  type = "Normal",
): void {
  const { namespace, name } = app.metadata;
  const id = `${name}.${hash(`${app.metadata["uid"]} ${reason} ${message}`).toString(16)}`;
  const old = c.api.get(`${namespace}/event/${id}`);
  const time = iso(c.now);
  if (old) {
    c.api.patch(`${namespace}/event/${id}`, { count: old["count"] + 1, lastTimestamp: time });
    return;
  }
  c.api.apply({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: id, namespace: namespace! },
    involvedObject: {
      apiVersion: app.apiVersion,
      kind: app.kind,
      name,
      namespace,
      uid: app.metadata["uid"],
    },
    type,
    reason,
    message,
    source: { component: "argocd-application-controller" },
    firstTimestamp: time,
    lastTimestamp: time,
    count: 1,
  });
}

/** logfmt, as logrus writes it. */
export function log(c: Container, msg: string, app?: Manifest, level = "info"): void {
  const about = app
    ? ` app-namespace=${app.metadata.namespace} app-qualified-name=${app.metadata.namespace}/${app.metadata.name} application=${app.metadata.name} project=${app["spec"].project ?? "default"}`
    : "";
  c.log(`time="${iso(c.now)}" level=${level} msg=${JSON.stringify(msg)}${about}`);
}
