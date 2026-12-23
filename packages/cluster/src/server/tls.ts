/** What Go says about a certificate that it does not accept. */
import { readCertificate } from "../shell/programs/pem";
import { iso, START } from "../util/time";

const CERTIFICATES = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;

const bundle = (base64: string): string[] => {
  try {
    return atob(base64).match(CERTIFICATES) ?? [];
  } catch {
    return [];
  }
};

/** Undefined when all is well, or when the server has no certificate or the client no bundle. */
export function certificateProblem(
  pem: string | undefined,
  caBundle: string | undefined,
  host: string,
  now: number,
): string | undefined {
  if (pem === undefined || !caBundle || caBundle === "-" || atob(caBundle) === "-")
    return undefined;
  const served = readCertificate(pem);
  if (!served) return "certificate signed by unknown authority";
  if (!served.dnsNames.includes(host))
    return `certificate is valid for ${served.dnsNames.join(", ")}, not ${host}`;
  const at = START + Math.floor(now) * 1000;
  const when = `certificate has expired or is not yet valid: current time ${iso(now)}`;
  if (at > Date.parse(served.notAfter)) return `${when} is after ${served.notAfter}`;
  if (at < Date.parse(served.notBefore)) return `${when} is before ${served.notBefore}`;
  const known = bundle(caBundle).some((ca) => readCertificate(ca)?.subject === served.issuer);
  return known ? undefined : "certificate signed by unknown authority";
}
