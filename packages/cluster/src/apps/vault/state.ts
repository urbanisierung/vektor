/** What the vault keeps on its volume, and how an answer of it looks. */
import type { Container, Reply } from "../../api";
import { hash } from "../../util/random";
import type { Json } from "../../util/json";
import { answer, stamp } from "../lib";

export interface Version {
  data: Record<string, Json> | null;
  created: string;
  deleted: string;
  destroyed: boolean;
}
export interface Entry {
  created: string;
  updated: string;
  current: number;
  versions: Record<number, Version>;
}
export interface Token {
  id: string;
  accessor: string;
  policies: string[];
  /** 0 for one that never ends. */
  ttl: number;
  /** In seconds of the cluster; 0 for never. */
  expires: number;
  issued: number;
  renewable: boolean;
  display: string;
  path: string;
  meta: Record<string, string> | null;
}
export interface Role {
  bound_service_account_names: string[];
  bound_service_account_namespaces: string[];
  token_policies: string[];
  token_ttl: number;
}
export interface State {
  shares: string[];
  threshold: number;
  cluster: string;
  kv: Record<string, Entry>;
  policies: Record<string, string>;
  tokens: Record<string, Token>;
  users: Record<string, { password: string; token_policies: string[] }>;
  roles: Record<string, Role>;
  audit: Record<string, { type: string; options: Record<string, string> }>;
  made: number;
}

export const PATH = "/vault/data";

const diskOf = (c: Container): Record<string, unknown> => c.disk(PATH) ?? c.memory;
export const stateOf = (c: Container): State | undefined => diskOf(c)["vault"] as State | undefined;
export const keep = (c: Container, state: State): State => (diskOf(c)["vault"] = state);

/** `n` letters and digits that follow from `text`. */
export function letters(text: string, n: number): string {
  const all = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let word = "";
  for (let i = 0; i < n; i++) word += all[hash(`${i} ${text}`) % all.length];
  return word;
}

export const emptyState = (shares: string[], threshold: number, cluster: string): State => ({
  shares,
  threshold,
  cluster,
  kv: {},
  policies: {},
  tokens: {},
  users: {},
  roles: {},
  audit: {},
  made: 0,
});

export function makeToken(
  c: Container,
  state: State,
  given: Partial<Token> & Pick<Token, "policies" | "display" | "path">,
): Token {
  const n = `${state.cluster} ${c.now} ${++state.made}`;
  const ttl = given.ttl ?? 768 * 3600;
  const token: Token = {
    id: `hvs.CAESI${letters(`token ${n}`, 90)}`,
    accessor: letters(`accessor ${n}`, 24),
    issued: c.now,
    renewable: true,
    meta: null,
    ...given,
    ttl,
    expires: ttl ? c.now + ttl : 0,
  };
  return (state.tokens[token.id] = token);
}

export const fail = (status: number, ...errors: string[]): Reply => answer({ errors }, status);
/** Vault puts some errors into a list of their own. */
export const several = (...errors: string[]): string =>
  `${errors.length} error${errors.length > 1 ? "s" : ""} occurred:\n${errors.map((e) => `\t* ${e}\n`).join("")}\n`;
export const denied = (): Reply => fail(403, several("permission denied"));
export const badToken = (): Reply => fail(403, several("permission denied", "invalid token"));
export const none = (): Reply => ({ status: 204, body: "" });

export function send(c: Container, data: unknown, auth: unknown = null, status = 200): Reply {
  const h = letters(`request ${c.now} ${c.pod.metadata.name}`, 32).toLowerCase();
  return answer(
    {
      request_id: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`,
      lease_id: "",
      renewable: false,
      lease_duration: 0,
      data,
      wrap_info: null,
      warnings: null,
      auth,
    },
    status,
  );
}

export const log = (c: Container, level: "INFO" | "WARN" | "ERROR", text: string): void =>
  c.log(`${stamp(c)} [${level}]${level.length > 4 ? " " : "  "}${text}`);
