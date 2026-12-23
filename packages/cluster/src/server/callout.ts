/** The API server calls a Service over https: admission and conversion webhooks. */
import type { Message, Reply } from "../api";
import { readyAddresses } from "../network/dns";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { certificateProblem } from "./tls";

/** A connection from the API server. */
export type Dial = (host: string, port: number, message: Message) => Reply;

/** The parsed reply. Throws what stops it, in the words of the API server. */
export function callout(
  { store, dial }: { store: Store; dial: Dial },
  { service, url, caBundle }: Json,
  seconds: number,
  body: Json,
): Json {
  const port: number = service?.port ?? 443;
  const target = service
    ? `https://${service.name}.${service.namespace}.svc:${port}${service.path ?? ""}`
    : String(url);
  const fail = (why: string): never => {
    throw new Error(`failed to call webhook: Post "${target}?timeout=${seconds}s": ${why}`);
  };
  const [, host = "", at = "443", path = "/"] =
    /^https:\/\/([^/:]+)(?::(\d+))?(.*)$/.exec(url ?? "") ?? [];
  let address = host;
  if (service) {
    const found = store.get("service", service.namespace, service.name);
    if (!found) return fail(`service "${service.name}" not found`);
    if (!found["spec"].ports?.some((p: Json) => p.port === port))
      return fail(`no service port ${port} found for service "${service.name}"`);
    const ready = readyAddresses(store, found);
    if (ready.length === 0) return fail(`no endpoints available for service "${service.name}"`);
    const { clusterIP } = found["spec"];
    address = clusterIP === "None" ? ready[0]!.ip : clusterIP;
  }
  const reply = dial(address, service ? port : Number(at), {
    protocol: "https",
    method: "POST",
    path: service ? (service.path ?? "/") : path,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (reply.error !== undefined)
    return fail(
      reply.error === "timeout"
        ? "context deadline exceeded"
        : reply.error === "refused"
          ? `dial tcp ${address}:${port}: connect: connection refused`
          : "EOF",
    );
  const name = service ? `${service.name}.${service.namespace}.svc` : host;
  const problem = certificateProblem(
    reply.headers?.["x-tls-certificate"],
    caBundle,
    name,
    store.now,
  );
  if (problem) return fail(`tls: failed to verify certificate: x509: ${problem}`);
  if (reply.status !== 200)
    return fail(
      reply.status === 404
        ? "the server could not find the requested resource"
        : `an error on the server (${JSON.stringify(reply.body)}) has prevented the request from succeeding`,
    );
  try {
    return JSON.parse(reply.body);
  } catch {
    return undefined;
  }
}
