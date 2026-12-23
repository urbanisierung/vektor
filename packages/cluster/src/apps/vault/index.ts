/** HashiCorp Vault: one server with file storage, sealed at every start of its process. */
import type { App, Container, Message, Reply } from "../../api";
import type { Json } from "../../util/json";
import { vaultCli } from "../../shell/programs/vault";
import { OPEN } from "../lib";
import { duration, kubernetesLogin, lookup, may, tokens, userpassLogin } from "./auth";
import { baselineState } from "./content";
import { kv } from "./kv";
import { badToken, denied, fail, log, none, send, stateOf } from "./state";
import { health, init, sealOf, sealStatus, sys, unseal, unsealed } from "./sys";

/** Somebody has set it up and opened it before the player came. */
const SET_UP = 60;

const CAPABILITY: Record<string, string> = {
  GET: "read",
  LIST: "list",
  POST: "update",
  PUT: "update",
  PATCH: "patch",
  DELETE: "delete",
};

/** Without a token: the seal and the logins. */
function open(c: Container, method: string, path: string, body: Json): Reply | undefined {
  if (path === "sys/seal-status") return sealStatus(c);
  if (path === "sys/health") return health(c);
  if (path === "sys/init") {
    if (method === "GET") return { status: 200, body: `{"initialized":${Boolean(stateOf(c))}}` };
    return init(c, body);
  }
  if (path === "sys/unseal") return unseal(c, body);
  return undefined;
}

function handle(c: Container, message: Message): Reply {
  const url = new URL(message.path ?? "/", "http://vault");
  const path = url.pathname.replace(/^\/v1\//, "").replace(/\/$/, "");
  const method = message.method ?? "GET";
  if (!url.pathname.startsWith("/v1/")) return fail(404);
  let body: Json = {};
  try {
    body = JSON.parse(message.body || "{}");
  } catch (error) {
    return fail(400, `failed to parse JSON input: ${(error as Error).message}`);
  }
  const free = open(c, method, path, body);
  if (free) return free;
  const state = stateOf(c);
  if (!state || !sealOf(c).open) return fail(503, "Vault is sealed");
  if (path === "auth/kubernetes/login") return kubernetesLogin(c, state, body);
  const login = /^auth\/userpass\/login\/(.+)$/.exec(path);
  if (login) return userpassLogin(c, state, login[1]!, body);

  const given =
    message.headers?.["x-vault-token"] ??
    message.headers?.["authorization"]?.replace(/^Bearer /, "");
  if (!given) return fail(403, "permission denied");
  const token = lookup(c, state, given);
  if (!token) return badToken();
  const list = method === "LIST" || url.searchParams.get("list") === "true";
  const [, section, key = ""] = /^secret\/(\w+)(?:\/(.*))?$/.exec(path) ?? [];
  const asked = list ? `${path}/` : path;
  const capability = list ? "list" : (CAPABILITY[method] ?? "read");
  if (!may(state, token, asked, capability)) return denied();
  if (section) return kv(c, state, section, key, method, url.searchParams, body);
  if (path.startsWith("auth/token/"))
    return tokens(c, state, token, path.slice("auth/token/".length), body) ?? fail(404);
  const [, kind, name] = /^auth\/(userpass\/users|kubernetes\/role)\/(.+)$/.exec(path) ?? [];
  if (kind === "userpass/users") {
    if (method === "DELETE") delete state.users[name!];
    else
      state.users[name!] = {
        password: body.password,
        token_policies: [body.token_policies ?? body.policies ?? []].flat(),
      };
    return none();
  }
  if (kind === "kubernetes/role") {
    const role = state.roles[name!];
    if (method === "GET") return role ? send(c, role) : fail(404);
    if (method === "DELETE") delete state.roles[name!];
    else
      state.roles[name!] = {
        bound_service_account_names: [body.bound_service_account_names ?? []].flat(),
        bound_service_account_namespaces: [body.bound_service_account_namespaces ?? []].flat(),
        token_policies: [body.token_policies ?? body.policies ?? []].flat(),
        token_ttl: duration(body.token_ttl ?? body.ttl, 3600),
      };
    return none();
  }
  if (path.startsWith("sys/"))
    return sys(c, state, path.slice(4), method, url.searchParams, body) ?? fail(404);
  return fail(404, `no handler for route "${path}". route entry not found.`);
}

function start(c: Container): void {
  c.log("==> Vault server configuration:\n");
  for (const line of [
    "Administrative Namespace: ",
    `             Api Address: http://${c.pod["status"]?.podIP ?? "127.0.0.1"}:8200`,
    "                     Cgo: disabled",
    '              Listener 1: tcp (addr: "0.0.0.0:8200", disable_request_limiter: "false", max_request_duration: "1m30s", tls: "disabled")',
    "               Log Level: info",
    "                   Mlock: supported: true, enabled: false",
    "           Recovery Mode: false",
    "                 Storage: file",
    `                 Version: Vault v${c.tag}, built 2026-01-06T08:33:05Z`,
  ])
    c.log(line);
  c.log("");
  c.log("==> Vault server started! Log data will stream in below:\n");
  log(c, "INFO", 'proxy environment: http_proxy="" https_proxy="" no_proxy=""');
  log(c, "INFO", "core: Initializing version history cache for core");
  if (!stateOf(c) && c.uptime < SET_UP) {
    baselineState(c);
    unsealed(c);
  }
}

export const vaultServer: App & { tags: readonly string[] } = {
  image: "hashicorp/vault",
  tags: ["1.21.2", "1.21.1", "1.20.4"],
  start,
  serve(c, port, message) {
    if (port !== 8200) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
  programs: { vault: vaultCli },
};
