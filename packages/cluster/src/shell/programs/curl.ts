import type { Builtin } from "../types";
import { options } from "./args";
import { address } from "./dns";
import { stamp } from "./openssl";
import { readCertificate } from "./pem";
import { peerProblem, trustedBy } from "../../network/tls";

const REASONS: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  301: "Moved Permanently",
  302: "Found",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

const LONG: Record<string, string> = {
  "--header": "-H",
  "--insecure": "-k",
  "--max-time": "-m",
  "--verbose": "-v",
  "--write-out": "-w",
};

const MORE = `More details here: https://curl.se/docs/sslcerts.html

curl failed to verify the legitimacy of the server and therefore could not
establish a secure connection to it. To learn more about this situation and
how to fix it, please visit the webpage mentioned above.
`;

/** `-H` and `--resolve` may come several times, so they are taken out before the other options. */
function repeated(args: readonly string[]) {
  const headers: Record<string, string> = {};
  const resolve: string[] = [];
  let cacert: string | undefined;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = LONG[args[i]!] ?? args[i]!;
    if (arg === "--resolve") resolve.push(args[++i] ?? "");
    else if (arg === "--cacert") cacert = args[++i] ?? "";
    else if (arg === "-H") {
      const header = args[++i] ?? "";
      const colon = header.indexOf(":");
      if (colon > 0) headers[header.slice(0, colon).toLowerCase()] = header.slice(colon + 1).trim();
    } else rest.push(arg);
  }
  return { headers, resolve, cacert, rest };
}

const statusLine = (status: number) => `HTTP/1.1 ${status} ${REASONS[status] ?? ""}`;

/** What `-v` says before the request leaves. */
function connecting(host: string, ip: string, port: number, tls: boolean): string {
  const resolved = ip === host ? "" : `* Host ${host}:${port} was resolved.\n* IPv4: ${ip}\n`;
  const hello = tls
    ? "* ALPN: curl offers h2,http/1.1\n* TLSv1.3 (OUT), TLS handshake, Client hello (1):\n"
    : "";
  return `${resolved}*   Trying ${ip}:${port}...\n${hello}`;
}

export const curl: Builtin = (args, context) => {
  const given = repeated(args);
  const { flags, values, rest } = options(given.rest, "Xdomw");
  const silent = flags.has("s") && !flags.has("S");
  const format = values.get("w");
  const writeOut = (status: number) => {
    if (format === undefined) return;
    const code = String(status).padStart(3, "0");
    context.write(
      1,
      format.replaceAll("%{http_code}", code).replaceAll("\\n", "\n").replaceAll("\\t", "\t"),
    );
  };
  const fail = (code: number, text: string): number => {
    writeOut(0);
    if (!silent) context.write(2, `curl: (${code}) ${text}\n`);
    return code;
  };
  const target = rest[0];
  if (!target) {
    context.write(2, "curl: try 'curl --help' or 'curl --manual' for more information\n");
    return 2;
  }
  let url: URL;
  try {
    url = new URL(target.includes("://") ? target : `http://${target}`);
  } catch {
    return fail(3, "URL rejected: Malformed input to a URL function");
  }
  const host = url.hostname;
  const tls = url.protocol === "https:";
  const port = Number(url.port || (tls ? 443 : 80));
  let pinned: string | undefined;
  for (const entry of given.resolve) {
    const [, name, at, to] = /^([^:]+):(\d+):(.+)$/.exec(entry) ?? [];
    if (!to) return fail(49, `Couldn't parse CURLOPT_RESOLVE entry '${entry}'`);
    if (name === host && Number(at) === port) pinned = to;
  }
  const data = values.get("d");
  if (data !== undefined) given.headers["content-type"] ??= "application/x-www-form-urlencoded";
  const head = flags.has("I");
  const method = values.get("X") ?? (head ? "HEAD" : data === undefined ? "GET" : "POST");
  const path = url.pathname + url.search;
  const headers: Record<string, string> = {
    host: url.host,
    "user-agent": "curl/8.17.0",
    accept: "*/*",
    ...given.headers,
  };
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
  const forwarded = local ? context.shell.forwards.get(port) : undefined;
  let ca: string | undefined;
  if (given.cacert !== undefined) {
    ca = context.file(given.cacert) ?? undefined;
    if (ca === undefined) return fail(77, `error setting certificate file: ${given.cacert}`);
  }
  const message = {
    ...(tls && { tls: true, insecure: flags.has("k") }),
    ...(ca !== undefined && { ca }),
    protocol: "http",
    method,
    path,
    headers,
    ...(data !== undefined && { body: data }),
  };
  const reply =
    forwarded?.(message) ??
    (local
      ? { error: "refused" as const }
      : context.cluster.dial(null, pinned ?? host, port, message));
  const verbose = (text: string) => {
    if (flags.has("v")) context.write(2, text);
  };
  const ip = flags.has("v") ? (pinned ?? address(context, host)) : null;
  if (reply.error !== "nxdomain" && ip !== null) verbose(connecting(host, ip, port, tls));
  if (reply.error !== undefined) {
    const where = `${host} port ${port}`;
    const limit = values.get("m");
    switch (reply.error) {
      case "nxdomain":
        return fail(6, `Could not resolve host: ${host}`);
      case "refused":
        return fail(7, `Failed to connect to ${where} after 2 ms: Couldn't connect to server`);
      case "timeout":
        return fail(
          28,
          limit === undefined
            ? `Failed to connect to ${where} after 130012 ms: Connection timed out`
            : `Connection timed out after ${Number(limit) * 1000 + 1} milliseconds`,
        );
      case "reset":
        return fail(56, "Recv failure: Connection reset by peer");
      case "tls": {
        fail(60, reply.detail ?? "SSL certificate problem: certificate has expired");
        if (!silent) context.write(2, MORE);
        return 60;
      }
    }
  }
  const received = Object.entries(reply.headers ?? {}).map(([k, v]) => `${k}: ${v}`);
  const shown = reply.certificate === undefined ? null : readCertificate(reply.certificate);
  if (tls && shown) {
    const problem = peerProblem(
      reply.certificate!,
      host,
      context.cluster.now,
      trustedBy(!!context.pod),
    );
    const name = shown.dnsNames.find((n) => n === host) ?? shown.dnsNames[0];
    verbose(
      [
        "* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384",
        "* Server certificate:",
        `*  subject: ${shown.subject}`,
        `*  start date: ${stamp(shown.notBefore)}`,
        `*  expire date: ${stamp(shown.notAfter)}`,
        ...(flags.has("k") ? [] : [`*  subjectAltName: host "${host}" matched cert's "${name}"`]),
        `*  issuer: ${shown.issuer}`,
        flags.has("k") && problem
          ? `*  SSL certificate verify result: ${problem.reason} (${problem.code}), continuing anyway.`
          : "*  SSL certificate verify ok.",
        "",
      ].join("\n"),
    );
  }
  verbose(
    [
      `* Connected to ${host} (${ip ?? host}) port ${port}`,
      `> ${method} ${path} HTTP/1.1`,
      ...Object.entries(headers).map(
        ([k, v]) => `> ${k.replace(/\b[a-z]/g, (c) => c.toUpperCase())}: ${v}`,
      ),
      "> ",
      `< ${statusLine(reply.status)}`,
      ...received.map((line) => `< ${line}`),
      "< ",
      "",
    ].join("\n"),
  );
  let out = "";
  if (head || flags.has("i"))
    out = `${statusLine(reply.status)}\n${received.map((line) => `${line}\n`).join("")}\n`;
  if (!head) out += reply.body;
  const file = values.get("o");
  if (file === undefined) context.write(1, out);
  else if (file !== "/dev/null") context.writeFile(file, out);
  if (flags.has("f") && reply.status >= 400) {
    writeOut(reply.status);
    return fail(22, `The requested URL returned error: ${reply.status}`);
  }
  writeOut(reply.status);
  return 0;
};
