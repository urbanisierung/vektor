/** Certificates of the game: a PEM block whose body is base64 of JSON instead of DER. */
export interface CertificateFields {
  subject: string;
  issuer: string;
  serial: string;
  /** ISO 8601. */
  notBefore: string;
  notAfter: string;
  dnsNames: string[];
}

export function certificatePem(fields: CertificateFields): string {
  const bytes = new TextEncoder().encode(JSON.stringify(fields));
  const body = btoa(String.fromCharCode(...bytes)).replace(/.{64}(?=.)/g, "$&\n");
  return `-----BEGIN CERTIFICATE-----\n${body}\n-----END CERTIFICATE-----\n`;
}

/** The first certificate in `pem`, null when there is none that can be read. */
export function readCertificate(pem: string): CertificateFields | null {
  const body = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/.exec(pem)?.[1];
  if (body === undefined) return null;
  try {
    const bytes = Uint8Array.from(atob(body.replace(/\s/g, "")), (c) => c.charCodeAt(0));
    const read = JSON.parse(new TextDecoder().decode(bytes)) as CertificateFields;
    return typeof read.subject === "string" && Array.isArray(read.dnsNames) ? read : null;
  } catch {
    return null;
  }
}
