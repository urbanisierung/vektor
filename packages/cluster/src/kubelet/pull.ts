/** What containerd says when an image cannot be had: our own registry, its logins, Docker Hub. */
import type { Manifest, Message, Reply } from "../api";
import type { Store } from "../store/store";
import { decode } from "../store/defaults";
import type { Json } from "../util/json";
import { hash } from "../util/random";
import { type Image, type Images, isOwn, parseImage } from "./images";

/** Where the image host's name leads. */
const ADDRESS = "10.0.0.50:443";

export interface Registry {
  store: Store;
  images: Images;
  /** A connection to the registry's pod. */
  dial(pod: Manifest, message: Message): Reply;
}

export interface Pull {
  error?: string | undefined;
  /** Names of pull secrets that there are not. */
  missing: string[];
}

interface Login {
  user: string;
  password: string;
}

function logins(store: Store, pod: Manifest, host: string): { found: Login[]; missing: string[] } {
  const found: Login[] = [];
  const missing: string[] = [];
  for (const { name } of (pod["spec"].imagePullSecrets ?? []) as { name: string }[]) {
    const secret = store.get("secret", pod.metadata.namespace, name);
    if (!secret) {
      missing.push(name);
      continue;
    }
    try {
      const config: Json = JSON.parse(decode(secret["data"]?.[".dockerconfigjson"] ?? ""));
      for (const [key, auth] of Object.entries<Json>(config.auths ?? {})) {
        if (key.replace(/^https?:\/\//, "").replace(/\/.*$/, "") !== host) continue;
        const [user = "", ...rest] = auth.auth ? decode(auth.auth).split(":") : [auth.username];
        found.push({ user, password: auth.auth ? rest.join(":") : auth.password });
      }
    } catch {
      // Not a docker config: the kubelet goes on without it.
    }
  }
  return { found, missing };
}

/** Written into the configuration of every node on the day they were set up. */
const nodeLogin = (store: Store): Login => ({
  user: "robot",
  password: decode(store.get("secret", "platform", "registry-users")?.["data"]?.robot ?? ""),
});

const failed = (code: string, reference: string, why: string): string =>
  `rpc error: code = ${code} desc = failed to pull and unpack image "${reference}": ${why}`;

/** Undefined when there is no registry of our own in this cluster: then the list decides. */
function ask(around: Registry, pod: Manifest, image: Image, host: string): Pull | undefined {
  const { store } = around;
  if (!store.get("statefulset", "platform", "registry")) return undefined;
  const { full, name, tag } = image;
  const reference = `${full}:${tag}`;
  const path = `/v2/${name}/manifests/${tag}`;
  const url = `https://${host}${path}`;
  const no = (why: string, code = "Unknown"): string =>
    failed(code, reference, `failed to resolve reference "${reference}": ${why}`);
  const { found, missing } = logins(store, pod, host);
  // A pod that names no pull secret uses the login of the node, as with a credential provider.
  const named = pod["spec"].imagePullSecrets?.length > 0;
  if (!named) found.push(nodeLogin(store));
  const server = store.get("pod", "platform", "registry-0");
  let status = 0;
  let login: Login | undefined;
  for (const l of found.length ? found : [undefined]) {
    const headers: Record<string, string> = {};
    if (l) headers["authorization"] = `Basic ${btoa(`${l.user}:${l.password}`)}`;
    const reply: Reply = server
      ? around.dial(server, { protocol: "http", method: "HEAD", path, headers })
      : { error: "refused" };
    if (reply.error !== undefined) {
      const why =
        reply.error === "timeout"
          ? `dial tcp ${ADDRESS}: i/o timeout`
          : `dial tcp ${ADDRESS}: connect: connection refused`;
      return { missing, error: no(`failed to do request: Head "${url}": ${why}`) };
    }
    status = reply.status;
    login = l;
    if (status !== 401) break;
  }
  const ready = server?.["status"]?.conditions?.some(
    (c: Json) => c.type === "Ready" && c.status === "True",
  );
  if (!ready && status < 500) status = 503;
  if (status === 200) return { missing };
  if (status === 404) return { missing, error: no(`${reference}: not found`, "NotFound") };
  if (status === 401) {
    const scope = `repository%3A${name.replaceAll("/", "%2F")}%3Apull`;
    const from = login
      ? `oauth token: unexpected status from POST request to https://${host}/auth/token`
      : `anonymous token: unexpected status from GET request to https://${host}/auth/token?scope=${scope}&service=${host}`;
    return { missing, error: no(`failed to authorize: failed to fetch ${from}: 401 Unauthorized`) };
  }
  const text = status === 503 ? "503 Service Unavailable" : "500 Internal Server Error";
  return { missing, error: no(`unexpected status from HEAD request to ${url}: ${text}`) };
}

function rateLimited(store: Store, node: string, image: Image): string | undefined {
  const annotations = store.get("node", "", node)?.metadata.annotations;
  if (annotations?.["hyperloaf.example/docker-io"] !== "rate-limited") return undefined;
  const reference = `${image.full}:${image.tag}`;
  const digest = [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => hash(`${n}${reference}`).toString(16).padStart(8, "0"))
    .join("");
  return failed(
    "Unknown",
    reference,
    `failed to copy: httpReadSeeker: failed open: unexpected status code https://registry-1.docker.io/v2/${image.name}/manifests/sha256:${digest}: 429 Too Many Requests - Server message: toomanyrequests: You have reached your unauthenticated pull rate limit. https://www.docker.com/increase-rate-limit`,
  );
}

export function pull(around: Registry, pod: Manifest, node: string, wanted: string): Pull {
  const image = parseImage(wanted);
  const host = image.full.slice(0, image.full.indexOf("/"));
  if (host === "docker.io") {
    const limit = rateLimited(around.store, node, image);
    if (limit) return { error: limit, missing: [] };
  }
  const own = isOwn(wanted) ? ask(around, pod, image, host) : undefined;
  return own ?? { error: around.images.trouble(wanted), missing: [] };
}
