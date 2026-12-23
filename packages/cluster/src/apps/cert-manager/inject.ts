/** Two helpers: ingress-shim makes Certificates for Ingresses, the cainjector fills in caBundles. */
import type { Container, Manifest } from "../../api";
import { equal, type Json } from "../../util/json";
import { GROUP, log, normal, ownedBy, ownerOf, V1 } from "./model";

export function ingressShim(c: Container, ingress: Manifest): void {
  const notes = ingress.metadata.annotations ?? {};
  const cluster = notes[`${GROUP}/cluster-issuer`];
  const name = cluster ?? notes[`${GROUP}/issuer`];
  if (!name) return;
  const issuerRef = { group: GROUP, kind: cluster ? "ClusterIssuer" : "Issuer", name };
  const { namespace } = ingress.metadata;
  for (const { secretName, hosts } of (ingress["spec"].tls ?? []) as Json[]) {
    if (!secretName || !hosts?.length) continue;
    const old = c.api.get(`${namespace}/certificate/${secretName}`);
    const spec = {
      dnsNames: hosts,
      issuerRef,
      secretName,
      usages: ["digital signature", "key encipherment"],
    };
    if (old && (!ownedBy(old, ingress) || equal(old["spec"], spec))) continue;
    c.api.apply({
      apiVersion: V1,
      kind: "Certificate",
      metadata: old?.metadata ?? {
        name: secretName,
        namespace: namespace!,
        ...(ingress.metadata.labels && { labels: ingress.metadata.labels }),
        ownerReferences: [ownerOf(ingress)],
      },
      spec,
    });
    const [reason, did] = old
      ? (["UpdateCertificate", "updated"] as const)
      : (["CreateCertificate", "created"] as const);
    normal(c, ingress, "ingress-shim", reason, `Successfully ${did} Certificate "${secretName}"`);
  }
}

const INJECT = `${GROUP}/inject-ca-from`;

/** The CA of the Secret of the Certificate that the annotation names. */
export function injectCa(c: Container, object: Manifest): void {
  const from = object.metadata.annotations?.[INJECT];
  if (!from) return;
  const [namespace = "", name = ""] = from.split("/");
  const secretName = c.api.get(`${namespace}/certificate/${name}`)?.["spec"].secretName;
  const bundle: string | undefined =
    secretName && c.api.get(`${namespace}/secret/${secretName}`)?.["data"]?.["ca.crt"];
  if (!bundle) return;
  const ref = `${object.kind.toLowerCase()}/${object.metadata.name}`;
  const fill = (config: Json): Json => ({ ...config, caBundle: bundle });
  let patch: object | undefined;
  if (object.kind === "CustomResourceDefinition") {
    const config = object["spec"].conversion?.webhook?.clientConfig;
    if (config && config.caBundle !== bundle)
      patch = { spec: { conversion: { webhook: { clientConfig: fill(config) } } } };
  } else {
    const hooks = (object["webhooks"] ?? []) as Json[];
    if (hooks.some((h) => h.clientConfig.caBundle !== bundle))
      patch = { webhooks: hooks.map((h) => ({ ...h, clientConfig: fill(h.clientConfig) })) };
  }
  if (!patch) return;
  c.api.patch(ref, patch);
  log(c, "I", "reconciler.go:143", "Updated object", {
    logger: "cert-manager.cainjector",
    kind: object.kind,
    name: object.metadata.name,
  });
}
