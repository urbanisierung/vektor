import type { Reply } from "../../api";
import type { Process, Usual } from "../../kubelet/process";
import { err, out, parseUrl } from "../lib";

const PHRASES: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  301: "Moved Permanently",
  302: "Found",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};
const phrase = (status: number): string => PHRASES[status] ?? "";
const head = (reply: Extract<Reply, { status: number }>): string =>
  [
    `HTTP/1.1 ${reply.status} ${phrase(reply.status)}`,
    ...Object.entries(reply.headers ?? {}).map(([k, v]) => `${k}: ${v}`),
    `content-length: ${reply.body.length}`,
    "",
    "",
  ].join("\r\n");

const address = (c: Process, host: string): string => {
  const found = c.resolve(host);
  return "addresses" in found ? found.addresses[0]! : host;
};

export const curl: Usual = (c, args, stdin) => {
  const headers: Record<string, string> = { "user-agent": "curl/8.17.0", accept: "*/*" };
  const flags = new Set<string>();
  let [url, method, body, format, wait]: (string | undefined)[] = [];
  let sink = false;
  let cacert: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const [name, inline] = a.startsWith("--") ? (a.split(/=(.*)/s) as [string, string?]) : [a];
    const value = (): string => inline ?? args[++i] ?? "";
    if (name === "-X" || name === "--request") method = value();
    else if (name === "-H" || name === "--header") {
      const [, key, text] = /^([^:]+):\s*(.*)$/.exec(value()) ?? [];
      if (key) headers[key.toLowerCase()] = text!;
    } else if (/^(-d|--data(-raw|-binary)?|--json)$/.test(name)) {
      body = value();
      if (body === "@-") body = stdin;
    } else if (name === "-w" || name === "--write-out") format = value();
    else if (name === "-o" || name === "--output") sink = value() !== "-";
    else if (name === "--cacert") cacert = value();
    else if (name === "-u" || name === "--user")
      headers["authorization"] = `Basic ${btoa(value())}`;
    else if (/^(-m|--max-time|--connect-timeout)$/.test(name)) wait = value();
    else if (name.startsWith("--")) flags.add(name.slice(2));
    else if (name.startsWith("-")) for (const f of name.slice(1)) flags.add(f);
    else url = name;
  }
  const has = (short: string, long: string): boolean => flags.has(short) || flags.has(long);
  const at = parseUrl(url ?? "");
  if (!at) return err("curl: (2) no URL specified\n", 2);
  const quiet = has("s", "silent") && !has("S", "show-error");
  const fail = (code: number, text: string): ReturnType<Usual> => ({
    code,
    stdout: format ? expand(format, 0) : "",
    stderr: quiet ? "" : `curl: (${code}) ${text}\n`,
  });
  const reply = c.dial(at.host, at.port, {
    protocol: "http",
    method: method ?? (has("I", "head") ? "HEAD" : body === undefined ? "GET" : "POST"),
    path: at.path,
    headers,
    ...(url?.startsWith("https://") && { tls: true, insecure: has("k", "insecure") }),
    ...(cacert !== undefined && { ca: c.file(cacert) ?? "" }),
    ...(body !== undefined && { body }),
  });
  if (reply.error !== undefined)
    switch (reply.error) {
      case "nxdomain":
        return fail(6, `Could not resolve host: ${at.host}`);
      case "refused":
        return fail(
          7,
          `Failed to connect to ${at.host} port ${at.port} after 1 ms: Could not connect to server`,
        );
      case "timeout":
        return fail(28, `Connection timed out after ${Number(wait ?? 30) * 1000 + 1} milliseconds`);
      case "tls":
        return fail(
          60,
          reply.detail ?? "SSL certificate problem: unable to get local issuer certificate",
        );
      default:
        return fail(52, "Empty reply from server");
    }
  if (has("f", "fail") && reply.status >= 400)
    return fail(22, `The requested URL returned error: ${reply.status}`);
  let stdout = has("i", "include") || has("I", "head") ? head(reply) : "";
  if (!has("I", "head") && !sink) stdout += reply.body;
  if (format) stdout += expand(format, reply.status);
  const ip = address(c, at.host);
  const verbose = has("v", "verbose")
    ? `* Connected to ${at.host} (${ip}) port ${at.port}\n> ${method ?? "GET"} ${at.path} HTTP/1.1\n> Host: ${at.host}\n>\n${head(reply).replaceAll(/^(?=.)/gm, "< ")}`
    : "";
  return { code: 0, stdout, stderr: verbose };
};
const expand = (format: string, status: number): string =>
  format.replaceAll("%{http_code}", String(status).padStart(3, "0")).replaceAll("\\n", "\n");

export const wget: Usual = (c, args) => {
  const url =
    args.find((a, i) => !a.startsWith("-") && !/^-(T|O|t)$/.test(args[i - 1] ?? "")) ?? "";
  const at = parseUrl(url);
  if (!at) return err("wget: missing URL\n");
  const reply = c.dial(at.host, at.port, {
    protocol: "http",
    method: "GET",
    path: at.path,
    headers: { "user-agent": "Wget" },
  });
  const start = args.some((a) => /^-\w*q/.test(a))
    ? ""
    : `Connecting to ${at.host}:${at.port} (${address(c, at.host)}:${at.port})\n`;
  if (reply.error !== undefined) {
    const why = {
      nxdomain: `bad address '${at.host}${at.port === 80 ? "" : `:${at.port}`}'`,
      refused: `can't connect to remote host (${address(c, at.host)}): Connection refused`,
      timeout: "download timed out",
      reset: "error getting response: Connection reset by peer",
      tls: "TLS error from peer (alert code 42): bad certificate",
    }[reply.error];
    return err(`${reply.error === "nxdomain" ? "" : start}wget: ${why}\n`);
  }
  if (reply.status >= 400)
    return err(
      `${start}wget: server returned error: HTTP/1.1 ${reply.status} ${phrase(reply.status)}\n`,
    );
  const print =
    args.some((a) => /^-\w*O-$/.test(a)) ||
    args.some((a, i) => a === "-" && args[i - 1]?.endsWith("O"));
  return { code: 0, stdout: print ? reply.body : "", stderr: start };
};

export const nslookup: Usual = (c, args) => {
  const [host] = args.filter((a) => !a.startsWith("-"));
  if (!host) return err("Usage: nslookup [-type=QUERY_TYPE] [-debug] HOST [DNS_SERVER]\n");
  const found = c.resolve(host);
  if ("error" in found && found.detail !== "no such host")
    return out(";; connection timed out; no servers could be reached\n\n", 1);
  const server = "Server:\t\t10.96.0.10\nAddress:\t10.96.0.10:53\n\n";
  if ("error" in found) return out(`${server}** server can't find ${host}: NXDOMAIN\n\n`, 1);
  return out(
    server +
      found.addresses.map((a) => `Name:\t${found.name ?? host}\nAddress: ${a}\n`).join("") +
      "\n",
  );
};

export const nc: Usual = (c, args) => {
  const [host, port] = args.filter((a, i) => !a.startsWith("-") && args[i - 1] !== "-w");
  if (!host || !port)
    return err("BusyBox v1.37.0 multi-call binary.\n\nUsage: nc [OPTIONS] HOST PORT\n");
  const loud = args.some((a) => /^-\w*v/.test(a));
  const reply = c.dial(host, Number(port), { protocol: "tcp" });
  const where = `${host} (${address(c, host)}:${port})`;
  if (reply.error === undefined)
    return { code: 0, stdout: "", stderr: loud ? `${where} open\n` : "" };
  if (reply.error === "nxdomain") return err(`nc: bad address '${host}'\n`);
  return err(
    `nc: ${where}: ${reply.error === "timeout" ? "Operation timed out" : "Connection refused"}\n`,
  );
};
