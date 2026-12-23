/** The distribution registry: the HTTP API v2 with htpasswd logins, on one volume. */
import type { App, Container, Message, Reply } from "../api";
import type { Process } from "../kubelet/process";
import { hash } from "../util/random";
import { answer, OPEN, page, stamp } from "./lib";

const DATA = "/var/lib/registry";
/** The list of what has been pushed; a broken one breaks every answer. */
const INDEX = "docker/registry/v2/index.json";

type Repositories = Record<string, string[]>;

const log = (c: Container, level: string, msg: string, more = ""): void =>
  c.log(
    `time="${stamp(c)}" level=${level} msg=${JSON.stringify(msg)}${more} service=registry version=v${c.tag}`,
  );

/** Undefined when the index cannot be read. */
function repositories(c: Container): Repositories | undefined {
  const all: Repositories = {};
  for (const [name, tags] of (c as Process).catalog()) all[name] = [...tags];
  const text = c.file(`${DATA}/${INDEX}`);
  if (text === undefined) return all;
  try {
    for (const [name, tags] of Object.entries(JSON.parse(text) as Repositories))
      all[name] = [...new Set([...(all[name] ?? []), ...tags])];
    return all;
  } catch {
    return undefined;
  }
}

const problem = (status: number, code: string, message: string, detail: unknown = null): Reply =>
  answer({ errors: [{ code, message, detail }] }, status);

const digestOf = (text: string): string =>
  `sha256:${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => hash(`${n}${text}`).toString(16).padStart(8, "0")).join("")}`;

function push(c: Container, name: string, tag: string): Reply {
  const space = c.space(DATA);
  const disk = c.disk(DATA);
  if (!disk || (space && space.free < 1 << 20)) {
    log(
      c,
      "error",
      "response completed with error",
      ` err.code=unknown err.detail="filesystem: write ${DATA}/docker/registry/v2/repositories/${name}/_uploads/data: no space left on device" http.response.status=500`,
    );
    return problem(500, "UNKNOWN", "unknown error", "no space left on device");
  }
  const text = disk[INDEX];
  const pushed = (typeof text === "string" ? JSON.parse(text) : {}) as Repositories;
  pushed[name] = [...new Set([...(pushed[name] ?? []), tag])];
  disk[INDEX] = JSON.stringify(pushed);
  return {
    status: 201,
    body: "",
    headers: { "docker-content-digest": digestOf(`${name}:${tag}`) },
  };
}

function route(c: Container, method: string, path: string): Reply {
  if (path === "/v2/" || path === "/v2") return answer({});
  const all = repositories(c);
  if (!all) {
    log(c, "error", "response completed with error", " err.code=unknown http.response.status=500");
    return problem(500, "UNKNOWN", "unknown error");
  }
  if (path === "/v2/_catalog") return answer({ repositories: Object.keys(all).toSorted() });
  const tags = /^\/v2\/(.+)\/tags\/list$/.exec(path);
  if (tags) {
    const found = all[tags[1]!];
    if (!found)
      return problem(404, "NAME_UNKNOWN", "repository name not known to registry", {
        name: tags[1],
      });
    return answer({ name: tags[1], tags: found.toSorted() });
  }
  if (/^\/v2\/.+\/blobs\/uploads\/?$/.test(path) && method === "POST")
    return (c.space(DATA)?.free ?? 0) < 1 << 20
      ? push(c, path.split("/blobs/")[0]!.slice(4), "")
      : { status: 202, body: "" };
  const [, name, reference] = /^\/v2\/(.+)\/manifests\/([^/]+)$/.exec(path) ?? [];
  if (!name || !reference) return page("404 page not found\n", 404);
  if (method === "PUT") return push(c, name, reference);
  if (!all[name]?.includes(reference))
    return problem(404, "MANIFEST_UNKNOWN", "manifest unknown", { Tag: reference });
  const digest = digestOf(`${name}:${reference}`);
  return {
    status: 200,
    body:
      method === "HEAD"
        ? ""
        : JSON.stringify({
            schemaVersion: 2,
            mediaType: "application/vnd.oci.image.manifest.v1+json",
            config: { mediaType: "application/vnd.oci.image.config.v1+json", digest },
          }),
    headers: {
      "content-type": "application/vnd.oci.image.manifest.v1+json",
      "docker-content-digest": digest,
    },
  };
}

function handle(c: Container, message: Message): Reply {
  const { method = "GET", path = "/" } = message;
  if (path === "/") return page("");
  const given = message.headers?.["authorization"];
  const wanted = `Basic ${btoa(`robot:${c.file("/auth/robot") ?? ""}`)}`;
  if (given !== wanted) {
    const why = given
      ? "invalid authorization credential"
      : "basic authentication credential is required";
    log(
      c,
      "warning",
      `error authorizing context: basic authentication challenge for realm "Registry Realm": ${why}`,
      ` http.request.method=${method} http.request.uri=${path}`,
    );
    const reply = problem(401, "UNAUTHORIZED", "authentication required");
    return reply.error === undefined
      ? {
          ...reply,
          headers: { ...reply.headers, "www-authenticate": 'Basic realm="Registry Realm"' },
        }
      : reply;
  }
  const reply = route(c, method, path.split("?")[0]!);
  if (reply.error === undefined && reply.status < 500)
    log(
      c,
      "info",
      "response completed",
      ` http.request.method=${method} http.request.uri=${path} http.response.status=${reply.status}`,
    );
  return reply;
}

export const registry: App & { tags: readonly string[] } = {
  image: "library/registry",
  tags: ["3.0.0"],
  start(c) {
    log(c, "warning", "No HTTP secret provided - generated random secret.");
    log(c, "info", "listening on [::]:5000");
  },
  serve(c, port, message) {
    if (port !== 5000) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
};
