/** What ingress-nginx does with a request that has reached one of its pods. */
import type { Manifest, Message, Reply } from "../api";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { readyAddresses } from "./dns";

const TITLES: Record<number, string> = {
  404: "Not Found",
  502: "Bad Gateway",
  503: "Service Temporarily Unavailable",
  504: "Gateway Time-out",
};

export function nginxError(status: number): Reply {
  const title = `${status} ${TITLES[status]}`;
  return {
    status,
    headers: { "content-type": "text/html", server: "nginx" },
    body: `<html>\r\n<head><title>${title}</title></head>\r\n<body>\r\n<center><h1>${title}</h1></center>\r\n<hr><center>nginx</center>\r\n</body>\r\n</html>\r\n`,
  };
}

const isUnder = (path: string, rule: Json): boolean =>
  rule.pathType === "Exact"
    ? path === rule.path
    : rule.path === "/" ||
      path === rule.path ||
      path.startsWith(`${rule.path.replace(/\/$/, "")}/`);

/** The rule for this host and path: an exact host before "*.…", the longest path first. */
export function route(
  store: Store,
  host: string,
  path: string,
): { ingress: Manifest; backend: Json } | undefined {
  const found: { ingress: Manifest; rule: Json; path: Json }[] = [];
  for (const ingress of store.list("ingress")) {
    const { ingressClassName, rules = [] } = ingress["spec"];
    if (
      store.get("ingressclass", "", ingressClassName ?? "")?.["spec"].controller !==
      "k8s.io/ingress-nginx"
    )
      continue;
    for (const rule of rules) {
      const fits =
        !rule.host ||
        rule.host === host ||
        (rule.host.startsWith("*.") && host.endsWith(rule.host.slice(1)));
      if (fits)
        for (const p of rule.http?.paths ?? [])
          if (isUnder(path, p)) found.push({ ingress, rule, path: p });
    }
  }
  const exact = (r: Json): number => (r.host === host ? 2 : r.host ? 1 : 0);
  found.sort((a, b) => exact(b.rule) - exact(a.rule) || b.path.path.length - a.path.path.length);
  return found[0] && { ingress: found[0].ingress, backend: found[0].path.backend };
}

/** `forward` connects from the nginx pod. `log` writes its access log. */
export function throughNginx(
  store: Store,
  message: Message,
  forward: (host: string, port: number, message: Message) => Reply,
  log: (line: string, error?: boolean) => void,
): Reply {
  const { method = "GET", path = "/", headers = {} } = message;
  const host = (headers["host"] ?? "").replace(/:\d+$/, "");
  const found = route(store, host, path.split("?")[0]!);
  let reply: Reply;
  let upstream = "-";
  if (!found) reply = nginxError(404);
  else {
    const { namespace } = found.ingress.metadata;
    const { name, port } = found.backend.service;
    const service = store.get("service", namespace, name);
    const number =
      port.number ?? service?.["spec"].ports?.find((p: Json) => p.name === port.name)?.port;
    upstream = `${namespace}-${name}-${number}`;
    if (!service || readyAddresses(store, service).length === 0) reply = nginxError(503);
    else {
      reply = forward(`${name}.${namespace}.svc.cluster.local`, number, message);
      if (reply.error !== undefined) {
        const why =
          reply.error === "timeout"
            ? "upstream timed out (110: Operation timed out)"
            : "connect() failed (111: Connection refused)";
        log(
          `[error] ${why} while connecting to upstream, server: ${host}, request: "${method} ${path} HTTP/2.0", upstream: "http://${upstream}${path}", host: "${host}"`,
          true,
        );
        reply = nginxError(reply.error === "timeout" ? 504 : 502);
      }
    }
  }
  if (reply.error === undefined)
    log(
      `"${method} ${path} HTTP/2.0" ${reply.status} ${reply.body.length} "-" "${headers["user-agent"] ?? "-"}" [${upstream}]`,
    );
  return reply;
}
