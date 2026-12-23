/** A connection to etcd: address, port and certificates must fit, or gRPC says why not. */
import { readCertificate } from "../../shell/programs/pem";
import { iso } from "../../util/time";
import type { Etcd } from "./member";

/** The texts of the files, "" for none. */
export interface Credentials {
  ca?: string;
  cert?: string;
}

const failed = (why: string): string => `connection error: desc = "${why}"`;
const handshake = (why: string): string =>
  failed(
    `transport: authentication handshake failed: tls: failed to verify certificate: x509: ${why}`,
  );

export interface Endpoint {
  secure: boolean;
  host: string;
  port: number;
}
export function parseEndpoint(text: string): Endpoint {
  const [, scheme, host = "", port] = /^(?:(\w+):\/\/)?([^:/]*)(?::(\d+))?/.exec(text)!;
  return { secure: scheme === "https", host, port: Number(port ?? 2379) };
}

/** `why`: as the balancer of the client reports it. */
export type Dialed = { etcd: Etcd; why?: undefined } | { why: string };

const LOCAL = /^(localhost|127\.0\.0\.1)$/;

/** From a program on the machine with the address `from`. */
export function connect(
  etcd: Etcd | undefined,
  from: string,
  endpoint: string,
  { ca = "", cert = "" }: Credentials,
): Dialed {
  const { secure, host, port } = parseEndpoint(endpoint);
  const at = LOCAL.test(host) ? "127.0.0.1" : host;
  const refused = `transport: Error while dialing: dial tcp ${at}:${port}: connect: connection refused`;
  if (!etcd?.ready) return { why: failed(refused) };
  const listener = etcd.clients.find(
    (u) =>
      u.port === port &&
      (LOCAL.test(u.host)
        ? at === "127.0.0.1" && from === etcd.address
        : u.host === at || u.host === "0.0.0.0"),
  );
  if (!listener) return { why: failed(refused) };
  if (!listener.secure)
    return secure
      ? {
          why: failed(
            "transport: authentication handshake failed: tls: first record does not look like a TLS handshake",
          ),
        }
      : { etcd };
  if (!secure) return { why: failed("error reading server preface: EOF") };
  const time = iso(etcd.process.now);
  const server = readCertificate(etcd.certificate);
  const stale = (c: { notBefore: string; notAfter: string } | null): boolean =>
    Boolean(c) && (time > c!.notAfter || time < c!.notBefore);
  if (!server || readCertificate(ca)?.subject !== server.issuer)
    return { why: handshake("certificate signed by unknown authority") };
  if (stale(server))
    return {
      why: handshake(
        `certificate has expired or is not yet valid: current time ${time} is after ${server.notAfter}`,
      ),
    };
  if (!server.dnsNames.includes(at) && !server.dnsNames.includes(host))
    return {
      why: handshake(
        /^[\d.]+$/.test(at)
          ? `certificate is valid for ${server.dnsNames.filter((n) => /^[\d.]+$|:/.test(n)).join(", ")}, not ${at}`
          : `certificate is valid for ${server.dnsNames.filter((n) => !/^[\d.]+$|:/.test(n)).join(", ")}, not ${at}`,
      ),
    };
  if (!etcd.authority) return { etcd };
  const client = readCertificate(cert);
  if (!client || client.issuer !== readCertificate(etcd.authority)?.subject || stale(client))
    return { why: `write tcp ${from}:45180->${at}:${port}: write: broken pipe` };
  return { etcd };
}
