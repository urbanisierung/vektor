/**
 * For all apps. The protocols between them, in `Message` and `Reply`:
 *
 *   tcp    nothing but a connection: `kubectl` probes and `nc`. Every app with a port answers it.
 *   http   as it is.
 *   sql    headers user, password, database, or session (from the headers of an earlier reply: an open
 *          connection survives a new password); body: SQL. Reply 200: a `Result` as JSON; 401: no
 *          login; 400: the statement failed. The body is then PostgreSQL's message.
 *   redis  body: a command line. Reply: the value as JSON, or `{ "error": "WRONGTYPE …" }`.
 *   amqp   headers user, password; method login, publish, consume; path: the queue; body: the
 *          message. Reply 200, 204 for an empty queue, 403 for a refused login.
 *   dns    path: a zone. 200 when CoreDNS serves it.
 */
import type { Container, Manifest, Output, Reply } from "../api";
import { iso } from "../util/time";
import { hash } from "../util/random";

export const OPEN: Reply = { status: 200, body: "" };

export const out = (stdout: string, code = 0): Output => ({ code, stdout, stderr: "" });
export const err = (stderr: string, code = 1): Output => ({ code, stdout: "", stderr });

export const page = (body: string, status = 200, type = "text/plain"): Reply => ({
  status,
  body,
  headers: { "content-type": type },
});
export const answer = (value: unknown, status = 200): Reply =>
  page(JSON.stringify(value), status, "application/json");

export interface Address {
  host: string;
  port: number;
  path: string;
}
/** Undefined for what is no URL. */
export function parseUrl(url: string): Address | undefined {
  const [, scheme = "http", host, port, path = "/"] =
    /^(?:(https?):\/\/)?([^/:?#\s]+)(?::(\d+))?([/?][^#]*)?/.exec(url) ?? [];
  if (!host) return undefined;
  return {
    host,
    port: Number(port ?? (scheme === "https" ? 443 : 80)),
    path: path.startsWith("/") ? path : `/${path}`,
  };
}

export function get(c: Container, url: string, path = ""): Reply {
  const at = parseUrl(url + path);
  if (!at) return { error: "nxdomain", detail: "Invalid URL" };
  return c.dial(at.host, at.port, { protocol: "http", method: "GET", path: at.path });
}

type Failure = Extract<Reply, { error: string }>;

/** What Go's net package says. */
export function goError({ error, detail }: Failure, host: string, port: number): string {
  switch (error) {
    case "nxdomain":
      return `dial tcp: lookup ${host} on 10.96.0.10:53: ${detail ?? "no such host"}`;
    case "timeout":
      return `dial tcp ${host}:${port}: i/o timeout`;
    case "refused":
      return `dial tcp ${host}:${port}: connect: connection refused`;
    case "reset":
      return `read tcp ${host}:${port}: read: connection reset by peer`;
    default:
      return "tls: failed to verify certificate: x509: certificate signed by unknown authority";
  }
}
/** And Node. */
export function nodeError({ error, detail }: Failure, host: string, port: number): string {
  switch (error) {
    case "nxdomain":
      return `getaddrinfo ${detail === "no such host" ? "ENOTFOUND" : "EAI_AGAIN"} ${host}`;
    case "timeout":
      return `connect ETIMEDOUT ${host}:${port}`;
    case "refused":
      return `connect ECONNREFUSED ${host}:${port}`;
    case "reset":
      return "read ECONNRESET";
    default:
      return "unable to verify the first certificate";
  }
}
/** And Java. */
export function javaError({ error, detail }: Failure, host: string, port: number): string {
  switch (error) {
    case "nxdomain":
      return `java.net.UnknownHostException: ${host}${detail === "no such host" ? "" : ": Temporary failure in name resolution"}`;
    case "timeout":
      return `java.net.SocketTimeoutException: Connect timed out: ${host}:${port}`;
    case "refused":
      return `java.net.ConnectException: Connection refused: ${host}:${port}`;
    case "reset":
      return "java.net.SocketException: Connection reset";
    default:
      return "javax.net.ssl.SSLHandshakeException: PKIX path building failed";
  }
}

/** "2026-03-13T08:00:05.417Z": the thousandths are made up, but always the same. */
export const stamp = (c: Container): string => {
  const ms = hash(`${c.pod.metadata.name}${c.now}`) % 1000;
  return iso(c.now).replace("Z", `.${String(ms).padStart(3, "0")}Z`);
};

/** Spring Boot's log line. */
export const java = (
  c: Container,
  level: "INFO" | "WARN" | "ERROR",
  thread: string,
  logger: string,
  text: string,
): void =>
  c.log(
    `${stamp(c)} ${level.padStart(5)} 1 --- [${thread.padStart(15).slice(-15)}] ${logger.padEnd(40)} : ${text}`,
  );

/** slog's JSON. */
export const go = (
  c: Container,
  level: "INFO" | "WARN" | "ERROR",
  msg: string,
  more: object = {},
): void => c.log(JSON.stringify({ time: stamp(c), level, msg, ...more }));

/** pino's, in its readable form. */
export const node = (c: Container, level: "info" | "warn" | "error", text: string): void =>
  c.log(`${stamp(c)} ${level}: ${text}`);

/** True once in `seconds`, not at the same time in all pods. */
export const every = (c: Container, seconds: number): boolean =>
  (c.age + hash(c.pod.metadata.name)) % seconds === 0;

/** A Kubernetes event, as a client writes it: the same again only raises the count. */
export function event(
  c: Container,
  about: Manifest,
  type: string,
  reason: string,
  message: string,
  component: string,
): void {
  const { name: of, namespace: own } = about.metadata;
  const namespace = own ?? "default";
  const id = `${namespace}/${about.kind}/${of} ${reason} ${message} ${String(about.metadata["uid"])}`;
  const name = `${of}.${hash(id).toString(16)}`;
  const old = c.api.get(`${namespace}/event/${name}`);
  const time = iso(c.now);
  if (old) {
    c.api.patch(`${namespace}/event/${name}`, { count: old["count"] + 1, lastTimestamp: time });
    return;
  }
  c.api.apply({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace },
    involvedObject: {
      apiVersion: about.apiVersion,
      kind: about.kind,
      name: of,
      ...(own && { namespace }),
      uid: about.metadata["uid"],
    },
    type,
    reason,
    message,
    source: { component },
    firstTimestamp: time,
    lastTimestamp: time,
    count: 1,
  });
}
