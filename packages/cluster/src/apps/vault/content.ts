/** What is in the vault on a good day: the truth about the passwords of the baseline. */
import type { Container } from "../../api";
import { BASELINE } from "../../baseline";
import { VAULT } from "../../baseline/vault";
import { decode } from "../../store/defaults";
import { write } from "./kv";
import { emptyState, keep, letters, type State } from "./state";

/** The Secrets that external-secrets makes, each with an entry of the same name. */
export const SYNCED = [
  "console/console-secrets",
  "platform/rabbitmq-users",
  "platform/registry-users",
];

const rule = (path: string, ...capabilities: string[]): string =>
  `path "${path}" {\n  capabilities = [${capabilities.map((c) => `"${c}"`).join(", ")}]\n}\n`;

const POLICIES: Record<string, string> = {
  "break-glass": `# Everything. For the night when nothing else helps. Somebody will ask you about it.\n${rule("*", "create", "read", "update", "patch", "delete", "list", "sudo")}`,
  developer: [
    rule("secret/data/console/*", "create", "read", "update"),
    rule("secret/metadata/*", "list"),
    rule("secret/metadata/console/*", "read", "list"),
  ].join("\n"),
  "external-secrets": [
    rule("secret/data/*", "read"),
    rule("secret/metadata/*", "read", "list"),
  ].join("\n"),
};

export function baselineState(c: Container): State {
  const state = emptyState([...VAULT.shares], VAULT.threshold, "vault-cluster-4f2a");
  state.policies = { ...POLICIES };
  state.tokens[VAULT.rootToken] = {
    id: VAULT.rootToken,
    accessor: letters("root accessor", 24),
    policies: ["root"],
    ttl: 0,
    expires: 0,
    issued: c.now,
    renewable: false,
    display: "root",
    path: "auth/token/root",
    meta: null,
  };
  state.roles["external-secrets"] = {
    bound_service_account_names: ["external-secrets"],
    bound_service_account_namespaces: ["platform"],
    token_policies: ["external-secrets"],
    token_ttl: 3600,
  };
  for (const path of SYNCED) {
    const [namespace, name] = path.split("/");
    const secret = BASELINE.find(
      (m) => m.kind === "Secret" && m.metadata.name === name && m.metadata.namespace === namespace,
    );
    const data = Object.entries((secret?.["data"] ?? {}) as Record<string, string>);
    write(c, state, path, Object.fromEntries(data.map(([k, v]) => [k, decode(v)])));
  }
  state.audit["file/"] = { type: "file", options: { file_path: "stdout" } };
  return keep(c, state);
}
