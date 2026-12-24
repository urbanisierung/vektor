/** TLS as a client sees it: what a server presents, and what is wrong with it. */
import type { Manifest } from "../api";
import { certificatePem, readCertificate } from "../shell/programs/pem";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { START } from "../util/time";

/** Signs for everybody who can prove a name: every client trusts it. */
export const PUBLIC_CA = "CN=Let's Encrypt R13";
/** Of the company: the laptops and browsers of the building trust it, the images in pods do not. */
export const COMPANY_CA = "CN=Hyperloaf Internal CA";

const NAME = "O=Acme Co, CN=Kubernetes Ingress Controller Fake Certificate";
/** What ingress-nginx shows when it has no certificate for a host. */
export const FAKE_CERTIFICATE = certificatePem({
  subject: NAME,
  issuer: NAME,
  serial: "5A:1E:C0:DE:00:01",
  notBefore: "2026-02-02T06:00:00Z",
  notAfter: "2027-02-02T06:00:00Z",
  dnsNames: ["ingress.local"],
});

export const covers = (pattern: string, host: string): boolean =>
  pattern === host ||
  (pattern.startsWith("*.") && host.slice(host.indexOf(".")) === pattern.slice(1));

/** The PEM in a TLS Secret, undefined when there is none that can be read. */
export function certificateOf(secret: Manifest | undefined): string | undefined {
  const data = secret?.["data"]?.["tls.crt"];
  try {
    const pem: string | undefined = data ? atob(data) : secret?.["stringData"]?.["tls.crt"];
    return pem && readCertificate(pem) ? pem : undefined;
  } catch {
    return undefined;
  }
}

/** What ingress-nginx presents for this host. It reloads as soon as a Secret changes. */
export function presented(store: Store, host: string): { pem: string; fake: boolean } {
  for (const ingress of store.list("ingress")) {
    const { ingressClassName, tls = [], rules = [] } = ingress["spec"];
    if (
      store.get("ingressclass", "", ingressClassName ?? "")?.["spec"].controller !==
      "k8s.io/ingress-nginx"
    )
      continue;
    if (!rules.some((r: Json) => r.host && covers(r.host, host))) continue;
    for (const entry of tls as Json[]) {
      if (entry.hosts && !entry.hosts.some((h: string) => covers(h, host))) continue;
      const secret = store.get("secret", ingress.metadata.namespace, entry.secretName ?? "");
      const pem = certificateOf(secret);
      if (pem) return { pem, fake: false };
    }
  }
  return { pem: FAKE_CERTIFICATE, fake: true };
}

export interface Problem {
  /** `X509_V_ERR_…` of OpenSSL; 62 is a name that does not match. */
  code: number;
  /** What OpenSSL calls it. */
  reason: string;
}

/** The chain is checked in the handshake, the name after it. */
export function peerProblem(
  pem: string,
  host: string,
  now: number,
  trusted: readonly string[],
): Problem | undefined {
  const c = readCertificate(pem);
  if (!c) return { code: 20, reason: "unable to get local issuer certificate" };
  if (!trusted.includes(c.issuer))
    return c.issuer === c.subject
      ? { code: 18, reason: "self-signed certificate" }
      : { code: 20, reason: "unable to get local issuer certificate" };
  const at = START + Math.floor(now) * 1000;
  if (at > Date.parse(c.notAfter)) return { code: 10, reason: "certificate has expired" };
  if (at < Date.parse(c.notBefore)) return { code: 9, reason: "certificate is not yet valid" };
  return c.dnsNames.some((name) => covers(name, host))
    ? undefined
    : { code: 62, reason: `no alternative certificate subject name matches` };
}

/** The line of curl. */
export const curlProblem = ({ code, reason }: Problem, host: string): string =>
  code === 62 ? `SSL: ${reason} target host name '${host}'` : `SSL certificate problem: ${reason}`;

/** The authorities in a file for `--cacert`. */
export const subjectsOf = (bundle: string): string[] =>
  (bundle.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) ?? []).flatMap(
    (pem) => readCertificate(pem)?.subject ?? [],
  );

export const trustedBy = (inPod: boolean): readonly string[] =>
  inPod ? [PUBLIC_CA] : [PUBLIC_CA, COMPANY_CA];
