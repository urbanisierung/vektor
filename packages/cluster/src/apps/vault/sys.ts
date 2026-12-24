/** sys/…: the seal, and what one configures. */
import type { Container, Reply } from "../../api";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { answer } from "../lib";
import { DEFAULT_POLICY } from "./policy";
import {
  emptyState,
  fail,
  keep,
  letters,
  log,
  makeToken,
  none,
  send,
  type State,
  stateOf,
} from "./state";

export interface Seal {
  open: boolean;
  parts: string[];
}
export const sealOf = (c: Container): Seal =>
  (c.memory["seal"] ??= { open: false, parts: [] }) as Seal;

const MOUNTS = [
  ["sys/", "system"],
  ["identity/", "identity"],
  ["cubbyhole/", "cubbyhole"],
  ["secret/", "kv"],
  ["auth/token/", "token"],
];

/** The lines of a server that has just been opened. */
export function unsealed(c: Container): void {
  sealOf(c).open = true;
  sealOf(c).parts = [];
  log(c, "INFO", "core: vault is unsealed");
  log(c, "INFO", "core: post-unseal setup starting");
  log(c, "INFO", "core: loaded wrapping token key");
  log(c, "INFO", "core: successfully setup plugin runtime catalog");
  for (const [path, type] of MOUNTS)
    log(
      c,
      "INFO",
      `core: successfully mounted: type=${type} version="" path=${path} namespace="ID: root. Path: "`,
    );
  log(c, "INFO", "core: restoring leases");
  log(c, "INFO", "core: post-unseal setup complete");
}

export function sealStatus(c: Container): Reply {
  const state = stateOf(c);
  const { open, parts } = sealOf(c);
  return answer({
    type: "shamir",
    initialized: Boolean(state),
    sealed: !open,
    t: state?.threshold ?? 0,
    n: state?.shares.length ?? 0,
    progress: parts.length,
    nonce: parts.length ? `${letters(`nonce ${parts[0]}`, 8)}-unseal`.toLowerCase() : "",
    version: c.tag,
    build_date: "2026-01-06T08:33:05Z",
    migration: false,
    ...(open && { cluster_name: "vault-cluster-4f2a", cluster_id: state!.cluster }),
    recovery_seal: false,
    storage_type: "file",
  });
}

export function health(c: Container): Reply {
  const initialized = Boolean(stateOf(c));
  const sealed = !sealOf(c).open;
  return answer(
    {
      initialized,
      sealed,
      standby: sealed,
      performance_standby: false,
      replication_performance_mode: "disabled",
      replication_dr_mode: "disabled",
      server_time_utc: Math.floor(Date.parse(iso(c.now)) / 1000),
      version: c.tag,
    },
    !initialized ? 501 : sealed ? 503 : 200,
  );
}

export function init(c: Container, body: Json): Reply {
  if (stateOf(c)) return fail(400, "Vault is already initialized");
  const { secret_shares: n = 5, secret_threshold: t = 3 } = body;
  if (t > n || t < 1) return fail(400, "invalid seal configuration: threshold larger than shares");
  const seed = `${c.now} ${c.pod.metadata["uid"] as string}`;
  const keys = Array.from({ length: n }, (_, i) => letters(`share ${i} ${seed}`, 44));
  const state = emptyState(keys, t, letters(seed, 36).toLowerCase());
  const root = makeToken(c, state, {
    policies: ["root"],
    ttl: 0,
    display: "root",
    path: "auth/token/root",
  });
  keep(c, state);
  log(c, "INFO", "core: security barrier not initialized");
  log(c, "INFO", `core: security barrier initialized: stored=1 shares=${n} threshold=${t}`);
  log(c, "INFO", "core: root token generated");
  return answer({ keys, keys_base64: keys, root_token: root.id });
}

export function unseal(c: Container, body: Json): Reply {
  const state = stateOf(c);
  const seal = sealOf(c);
  if (body.reset) {
    if (seal.open) return fail(400, "vault is unsealed");
    seal.parts = [];
    return sealStatus(c);
  }
  const { key } = body;
  if (!key)
    return fail(400, "'key' must be specified in request body as JSON, or 'reset' set to true");
  if (!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(key))
    return fail(400, "'key' must be a valid hex or base64 string");
  if (!state) return fail(400, "Vault is not initialized");
  if (seal.open || seal.parts.includes(key)) return sealStatus(c);
  seal.parts.push(key);
  if (seal.parts.length < state.threshold) return sealStatus(c);
  if (!seal.parts.every((p) => state.shares.includes(p))) {
    seal.parts = [];
    return fail(400, "Unseal failed, invalid key");
  }
  unsealed(c);
  return sealStatus(c);
}

export function reseal(c: Container): Reply {
  Object.assign(sealOf(c), { open: false, parts: [] });
  log(c, "INFO", "core: marked as sealed");
  log(c, "INFO", "core: pre-seal teardown starting");
  log(c, "INFO", "core: pre-seal teardown complete");
  log(c, "INFO", "core: vault is sealed");
  return none();
}

const mount = (type: string, options: object | null = null): object => ({
  accessor: `${type}_${letters(type, 8).toLowerCase()}`,
  config: { default_lease_ttl: 0, max_lease_ttl: 0, force_no_cache: false },
  description: "",
  options,
  type,
});

/** Below sys/, for a token that may. */
export function sys(
  c: Container,
  state: State,
  path: string,
  method: string,
  query: URLSearchParams,
  body: Json,
): Reply | null {
  if (path === "seal") return reseal(c);
  if (path === "mounts")
    return send(c, {
      "cubbyhole/": mount("cubbyhole"),
      "identity/": mount("identity"),
      "secret/": mount("kv", { version: "2" }),
      "sys/": mount("system"),
    });
  if (path === "auth")
    return send(c, {
      "kubernetes/": mount("kubernetes"),
      "token/": mount("token"),
      "userpass/": mount("userpass"),
    });
  const [first, , name] = path.split("/");
  if (first === "audit") {
    const device = `${path.slice("audit/".length).replace(/\/$/, "")}/`;
    if (method === "GET")
      return send(
        c,
        Object.fromEntries(
          Object.entries(state.audit).map(([p, a]) => [p, { ...a, description: "", path: p }]),
        ),
      );
    if (method === "DELETE") delete state.audit[device];
    else if (state.audit[device]) return fail(400, `path already in use at ${device}`);
    else state.audit[device] = { type: body.type, options: body.options ?? {} };
    return none();
  }
  if (first !== "policies" && first !== "policy") return null;
  const wanted = first === "policy" ? path.split("/")[1] : name;
  if (!wanted) {
    const keys = [...Object.keys(state.policies), "default", "root"].toSorted();
    return query.get("list") === "true" || method === "LIST" || first === "policy"
      ? send(c, { keys, policies: keys })
      : null;
  }
  if (method === "GET") {
    const text = wanted === "default" ? DEFAULT_POLICY : state.policies[wanted];
    return text === undefined ? fail(404) : send(c, { name: wanted, policy: text });
  }
  if (wanted === "root" || (method === "DELETE" && wanted === "default"))
    return fail(400, `cannot update "${wanted}" policy`);
  if (method === "DELETE") delete state.policies[wanted];
  else if (body.policy === undefined) return fail(400, "'policy' parameter not supplied or empty");
  else state.policies[wanted] = body.policy;
  return none();
}
