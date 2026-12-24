/** The `vault` CLI, speaking Vault's HTTP API. */
import type { Container, Output } from "../../api";
import { askShare } from "../session";
import type { Builtin, Context } from "../types";

const DEFAULT_ADDR = "http://vault.platform:8200";
/** These names mean the Vault of this cluster, reached straight at its pod. */
const OURS = /^(vault(\.platform(\.svc(\.cluster\.local)?)?)?|localhost|127\.0\.0\.1)$/;

// What Vault sends is JSON of many shapes.
// oxlint-disable-next-line typescript/no-explicit-any
type Json = any;

class Failure {
  readonly text: string;
  readonly code: number;
  constructor(text: string, code = 2) {
    this.text = text;
    this.code = code;
  }
}

/** A reply that is an error: the CLI says what it was doing, and where. */
class Refused extends Failure {
  readonly status: number;
  constructor(status: number, method: string, url: string, errors: string[]) {
    super(
      `Error making API request.\n\nURL: ${method} ${url}\nCode: ${status}. Errors:\n\n${errors.map((e) => `* ${e}`).join("\n")}`,
    );
    this.status = status;
  }
}

function client(context: Context) {
  const address = context.env["VAULT_ADDR"] || DEFAULT_ADDR;
  const home = context.env["HOME"] ?? "";
  const stored = context.env["VAULT_TOKEN"] || context.file(`${home}/.vault-token`)?.trim();
  return (method: string, path: string, body?: object, token = stored): Json => {
    let url: URL;
    try {
      url = new URL(address);
    } catch {
      throw new Failure(`Error initializing client: parse "${address}": invalid URL`, 1);
    }
    const ours = OURS.test(url.hostname);
    const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
    const full = `${address.replace(/\/$/, "")}${path}`;
    const reply = context.cluster.dial(
      ours ? "platform/pod/vault-0" : context.pod || null,
      ours ? "localhost" : url.hostname,
      port,
      {
        protocol: "http",
        method,
        path,
        headers: token ? { "x-vault-token": token } : {},
        ...(body && { body: JSON.stringify(body) }),
      },
    );
    if (reply.error !== undefined) {
      const why = {
        nxdomain: `dial tcp: lookup ${url.hostname}: no such host`,
        refused: `dial tcp ${url.host}: connect: connection refused`,
        timeout: `dial tcp ${url.host}: i/o timeout`,
        reset: "read: connection reset by peer",
        tls: `tls: ${reply.detail ?? "failed to verify certificate"}`,
      }[reply.error];
      throw new Failure(`Get "${full}": ${why}`);
    }
    let parsed: Json = {};
    try {
      parsed = reply.body ? JSON.parse(reply.body) : {};
    } catch {
      parsed = { errors: [reply.body] };
    }
    // A deleted version of a secret: not found, but with something to show.
    if (reply.status === 404 && parsed.data?.metadata) return parsed;
    if (reply.status >= 400) throw new Refused(reply.status, method, full, parsed.errors ?? []);
    return parsed;
  };
}

const show = (value: unknown): string => {
  if (value === null || value === undefined) return "<nil>";
  if (Array.isArray(value)) return `[${value.map(show).join(" ")}]`;
  if (typeof value === "object")
    return `map[${Object.entries(value)
      .map(([k, v]) => `${k}:${show(v)}`)
      .join(" ")}]`;
  return String(value);
};

function table(rows: [string, unknown][], head = "Key"): string {
  const all: [string, string][] = [
    [head, "Value"],
    ["-".repeat(head.length), "-----"],
    ...rows.map(([k, v]): [string, string] => [k, show(v)]),
  ];
  const width = Math.max(...all.map(([k]) => k.length)) + 4;
  return all.map(([k, v]) => `${k.padEnd(width)}${v}\n`).join("");
}

function section(name: string, body: string): string {
  const width = Math.max(...body.split("\n").map((l) => l.length));
  const pad = "=".repeat(Math.max(2, Math.floor((width - name.length - 2) / 2)));
  return `${pad} ${name} ${pad}\n${body}`;
}

function sealStatus(context: Context, s: Json): number {
  const rows: [string, unknown][] = [
    ["Seal Type", s.type],
    ["Initialized", s.initialized],
    ["Sealed", s.sealed],
    ["Total Shares", s.n],
    ["Threshold", s.t],
  ];
  if (s.sealed)
    rows.push(["Unseal Progress", `${s.progress}/${s.t}`], ["Unseal Nonce", s.nonce || "n/a"]);
  rows.push(["Version", s.version], ["Storage Type", s.storage_type]);
  if (s.cluster_name) rows.push(["Cluster Name", s.cluster_name], ["Cluster ID", s.cluster_id]);
  rows.push(["HA Enabled", s.ha_enabled ?? false]);
  context.write(1, table(rows));
  return s.sealed ? 2 : 0;
}

const tokenRows = (id: string, data: Json): [string, unknown][] => [
  ["token", id],
  ["token_accessor", data.accessor ?? "n/a"],
  ["token_duration", data.ttl ? `${data.ttl}s` : "∞"],
  ["token_renewable", data.renewable ?? false],
  ["token_policies", JSON.stringify(data.policies ?? [])],
  ["identity_policies", "[]"],
  ["policies", JSON.stringify(data.policies ?? [])],
];

const FLAGS = new Set(["field", "mount", "version", "versions", "cas", "reset"]);

function run(args: string[], context: Context): number {
  const api = client(context);
  const flags: Record<string, string> = {};
  const words: string[] = [];
  for (const arg of args) {
    const flag = /^--?([a-z][a-z-]*)(?:=(.*))?$/s.exec(arg);
    if (!flag) words.push(arg);
    else if (FLAGS.has(flag[1]!)) flags[flag[1]!] = flag[2] ?? "";
    else throw new Failure(`flag provided but not defined: -${flag[1]}`, 1);
  }
  const [command, ...rest] = words;
  const unknown = () =>
    new Failure(
      `Usage: vault <command> [args]\n\nThis terminal knows: status, operator init|unseal|seal, login,\nkv get|put|list|delete|undelete|destroy, policy list|read, token lookup.`,
      1,
    );
  /** What the CLI was doing, in front of the reason. */
  const doing = <T>(what: string, call: () => T): T => {
    try {
      return call();
    } catch (error) {
      if (!(error instanceof Failure)) throw error;
      throw new Failure(`${what}: ${error.text}`, error.code);
    }
  };

  if (command === "status")
    return sealStatus(
      context,
      doing("Error checking seal status", () => api("GET", "/v1/sys/seal-status")),
    );

  if (command === "operator" && rest[0] === "unseal") {
    const key = rest[1] === "-" ? context.stdin.trim() : rest[1];
    if ("reset" in flags) {
      sealStatus(
        context,
        doing("Error unsealing", () => api("PUT", "/v1/sys/unseal", { reset: true })),
      );
      return 0;
    }
    // At a terminal of its own the share is asked for.
    if (!key && "shell" in context && !context.piped) {
      askShare(context.shell, (share, streams) => {
        const at = context.shell.context(streams);
        return vault(["operator", "unseal", share], at) as number;
      });
      return 0;
    }
    if (!key)
      throw new Failure(
        "file descriptor 0 is not a terminal. Pass the key: vault operator unseal KEY",
        1,
      );
    const reply = doing("Error unsealing", () => api("PUT", "/v1/sys/unseal", { key }));
    sealStatus(context, reply);
    return 0;
  }

  if (command === "operator" && rest[0] === "seal") {
    doing("Error sealing", () => api("PUT", "/v1/sys/seal"));
    context.write(1, "Success! Vault is sealed.\n");
    return 0;
  }

  if (command === "operator" && rest[0] === "init") {
    const reply = doing("Error initializing", () => api("PUT", "/v1/sys/init", {}));
    const keys = (reply.keys as string[]).map((k, i) => `Unseal Key ${i + 1}: ${k}`).join("\n");
    context.write(
      1,
      `${keys}\n\nInitial Root Token: ${reply.root_token}\n\nVault initialized with 5 key shares and a key threshold of 3. Please securely\ndistribute the key shares printed above.\n`,
    );
    return 0;
  }

  if (command === "login") {
    const token = !rest[0] || rest[0] === "-" ? context.stdin.trim() : rest[0];
    if (!token)
      throw new Failure(
        "file descriptor 0 is not a terminal. Pass the token: vault login TOKEN",
        1,
      );
    const { data } = doing("Error authenticating: error looking up token", () =>
      api("GET", "/v1/auth/token/lookup-self", undefined, token),
    );
    context.writeFile(`${context.env["HOME"] ?? ""}/.vault-token`, token);
    context.write(
      1,
      `Success! You are now authenticated. The token information displayed below
is already stored in the token helper. You do NOT need to run "vault login"
again. Future Vault requests will automatically use this token.

${table(tokenRows(token, data))}`,
    );
    return 0;
  }

  if (command === "token" && rest[0] === "lookup") {
    const { data } = doing("Error looking up token", () =>
      api("GET", "/v1/auth/token/lookup-self"),
    );
    context.write(1, table(Object.entries(data).toSorted(([a], [b]) => a.localeCompare(b))));
    return 0;
  }

  if (command === "policy" && rest[0] === "list") {
    const { data } = doing("Error listing policies", () =>
      api("GET", "/v1/sys/policies/acl?list=true"),
    );
    context.write(1, `${data.keys.join("\n")}\n`);
    return 0;
  }

  if (command === "policy" && rest[0] === "read" && rest[1]) {
    const name = rest[1];
    try {
      const { data } = api("GET", `/v1/sys/policies/acl/${name}`);
      context.write(1, `${String(data.policy).replace(/\n$/, "")}\n`);
      return 0;
    } catch (error) {
      if (error instanceof Refused && error.status === 404)
        throw new Failure(`No policy named: ${name}`);
      if (error instanceof Failure)
        throw new Failure(`Error reading policy named ${name}: ${error.text}`);
      throw error;
    }
  }

  const [verb, given, ...pairs] = rest;
  const changes = ["delete", "undelete", "destroy"];
  if (command !== "kv" || !["get", "put", "list", ...changes].includes(verb ?? "")) throw unknown();
  if (!given) throw new Failure("Not enough arguments (expected 1, got 0)", 1);
  const parts = given.replace(/\/$/, "").split("/");
  const mount = flags["mount"] || parts.shift()!;
  const key = parts.join("/");
  const path = `${mount}/${verb === "list" ? "metadata" : "data"}/${key}`;
  /** An empty 404 means there is nothing, which the CLI says in its own words. */
  const kv = (what: string, call: () => Json): Json => {
    try {
      return call();
    } catch (error) {
      if (error instanceof Refused && error.status === 404)
        throw new Failure(`No value found at ${path}`);
      if (error instanceof Failure)
        throw new Failure(`Error ${what} ${path}: ${error.text}`, error.code);
      throw error;
    }
  };
  const secretPath = section("Secret Path", `${path}\n`);
  const metadata = (m: Json): string =>
    section(
      "Metadata",
      table([
        ["created_time", m.created_time],
        ["custom_metadata", m.custom_metadata],
        ["deletion_time", m.deletion_time || "n/a"],
        ["destroyed", m.destroyed],
        ["version", m.version],
      ]),
    );

  if (changes.includes(verb!)) {
    const versions = flags["versions"]?.split(",").map(Number);
    if (verb !== "delete" && !versions)
      throw new Failure(
        'No versions provided, use the "-versions" flag to specify the version to ' + verb,
        1,
      );
    const at = `${mount}/${versions ? verb : "data"}/${key}`;
    doing(
      `Error ${verb === "delete" ? "deleting" : verb === "undelete" ? "undeleting" : "destroying"} ${at}`,
      () => api(versions ? "POST" : "DELETE", `/v1/${at}`, versions && { versions }),
    );
    context.write(
      1,
      `Success! Data ${verb === "delete" ? "deleted (if it existed)" : verb === "undelete" ? "written" : "written"} to: ${at}\n`,
    );
    return 0;
  }
  if (verb === "list") {
    const { data } = kv("listing", () => api("GET", `/v1/${path}?list=true`));
    context.write(1, `Keys\n----\n${data.keys.join("\n")}\n`);
    return 0;
  }
  if (verb === "put") {
    if (pairs.length === 0) throw new Failure("Must supply data", 1);
    const values: Record<string, string> = {};
    for (const pair of pairs) {
      const [, name, value] = /^([^=]+)=(.*)$/s.exec(pair) ?? [];
      if (!name) throw new Failure(`Failed to parse K=V data: invalid key/value pair "${pair}"`, 1);
      const from = value!.startsWith("@") ? context.file(value!.slice(1)) : value!;
      if (from === null)
        throw new Failure(`Failed to parse K=V data: ${value}: no such file or directory`, 1);
      values[name] = from;
    }
    const options = "cas" in flags ? { cas: Number(flags["cas"]) } : undefined;
    const { data } = kv("writing data to", () =>
      api("POST", `/v1/${path}`, { data: values, ...(options && { options }) }),
    );
    context.write(1, `${secretPath}\n${metadata(data)}`);
    return 0;
  }
  const version = flags["version"] ? `?version=${flags["version"]}` : "";
  const { data } = kv("reading", () => api("GET", `/v1/${path}${version}`));
  const field = flags["field"];
  if (field !== undefined) {
    if (!(field in data.data)) throw new Failure(`Field "${field}" not present in secret`, 1);
    context.write(1, `${show(data.data[field])}\n`);
    return 0;
  }
  if (!data.data) {
    context.write(1, `${secretPath}\n${metadata(data.metadata)}`);
    return 0;
  }
  const values = section("Data", table(Object.entries(data.data)));
  context.write(1, `${secretPath}\n${metadata(data.metadata)}\n${values}`);
  return 0;
}

export const vault: Builtin = (args, context) => {
  try {
    return run(args, context);
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    context.write(2, `${error.text}\n`);
    return error.code;
  }
};

/**
 * The same CLI inside the vault's own pod, for the app's `programs`:
 * `kubectl exec -n platform vault-0 -- vault status`. The token of a login lasts as long as the pod.
 */
export function vaultCli(c: Container, args: readonly string[], stdin: string): Output {
  const result = { code: 0, stdout: "", stderr: "" };
  const inside = {
    cluster: { dial: (_from: unknown, ...to: Parameters<Container["dial"]>) => c.dial(...to) },
    env: { VAULT_ADDR: "http://127.0.0.1:8200", HOME: "/home/vault", ...c.env },
    stdin,
    pod: "",
    file: (path: string) =>
      (c.memory[`file:${path}`] as string | undefined) ?? c.file(path) ?? null,
    writeFile: (path: string, text: string) => (c.memory[`file:${path}`] = text),
    write: (fd: 1 | 2, text: string) => (result[fd === 1 ? "stdout" : "stderr"] += text),
  };
  // Only these parts of a terminal are used.
  result.code = vault([...args], inside as unknown as Context) as number;
  return result;
}
