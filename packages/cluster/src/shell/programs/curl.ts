import type { Builtin } from "../types";
import { options } from "./args";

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

/** `-H` may come several times, so headers are taken out before the other options. */
function headers(args: readonly string[]) {
  const found: Record<string, string> = {};
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== "-H") {
      rest.push(args[i]!);
      continue;
    }
    const header = args[++i] ?? "";
    const colon = header.indexOf(":");
    if (colon > 0) found[header.slice(0, colon).toLowerCase()] = header.slice(colon + 1).trim();
  }
  return { found, rest };
}

export const curl: Builtin = (args, context) => {
  const h = headers(args);
  const { flags, values, rest } = options(h.rest, "Xdo");
  const silent = flags.has("s") && !flags.has("S");
  const fail = (code: number, text: string): number => {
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
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  const data = values.get("d");
  if (data !== undefined) h.found["content-type"] ??= "application/x-www-form-urlencoded";
  const head = flags.has("I");
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
  const forwarded = local ? context.shell.forwards.get(port) : undefined;
  const message = {
    protocol: "http",
    method: values.get("X") ?? (head ? "HEAD" : data === undefined ? "GET" : "POST"),
    path: url.pathname + url.search,
    headers: { host: url.host, "user-agent": "curl/8.17.0", ...h.found },
    ...(data !== undefined && { body: data }),
  };
  const reply =
    forwarded?.(message) ??
    (local ? { error: "refused" as const } : context.cluster.dial(null, host, port, message));
  if (reply.error !== undefined) {
    const where = `${host} port ${port}`;
    switch (reply.error) {
      case "nxdomain":
        return fail(6, `Could not resolve host: ${host}`);
      case "refused":
        return fail(7, `Failed to connect to ${where} after 2 ms: Couldn't connect to server`);
      case "timeout":
        return fail(28, `Failed to connect to ${where} after 130012 ms: Connection timed out`);
      case "reset":
        return fail(56, "Recv failure: Connection reset by peer");
      case "tls":
        return fail(60, `SSL certificate problem: ${reply.detail ?? "certificate has expired"}`);
    }
  }
  let out = "";
  if (head || flags.has("i")) {
    const lines = Object.entries(reply.headers ?? {}).map(([k, v]) => `${k}: ${v}\n`);
    out = `HTTP/1.1 ${reply.status} ${REASONS[reply.status] ?? ""}\n${lines.join("")}\n`;
  }
  if (!head) out += reply.body;
  const file = values.get("o");
  if (file === undefined) context.write(1, out);
  else if (file !== "/dev/null") context.writeFile(file, out);
  return 0;
};
