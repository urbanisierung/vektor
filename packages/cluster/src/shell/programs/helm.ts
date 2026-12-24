/** The `helm` CLI. Releases are release Secrets, read and written with the user's rights. */
import type { Manifest } from "../../api";
import { iso } from "../../util/time";
import { computing } from "../pause";
import type { Builtin, Context } from "../types";

// Values and objects of any shape.
// oxlint-disable-next-line typescript/no-explicit-any
type Json = any;

export interface Release {
  name: string;
  namespace: string;
  version: number;
  info: { status: string; description: string; last_deployed: string };
  chart: {
    metadata: { name: string; version: string; appVersion?: string };
    /** `data` is base64 of the template's text. */
    templates: { name: string; data: string }[];
    values: Json;
  };
  config: Json;
  /** JSON objects separated by "---\n". */
  manifest: string;
}

const base64 = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const bytes = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

const through = async (
  { timers }: Context,
  data: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> =>
  new Uint8Array(
    await computing(
      timers,
      new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer(),
    ),
  );

const secretName = (r: Release): string => `sh.helm.release.v1.${r.name}.v${r.version}`;
const labels = (r: Release) => ({
  owner: "helm",
  name: r.name,
  status: r.info.status,
  version: String(r.version),
});
const secret = (r: Release, release: string): Manifest => ({
  apiVersion: "v1",
  kind: "Secret",
  type: "helm.sh/release.v1",
  metadata: { name: secretName(r), namespace: r.namespace, labels: labels(r) },
  data: { release: btoa(release) },
});

/** For content authors: the release as plain JSON. */
export const helmRelease = (release: Release): Manifest =>
  secret(release, base64(utf8(JSON.stringify(release))));

const packed = async (context: Context, r: Release): Promise<string> =>
  base64(await through(context, utf8(JSON.stringify(r)), new CompressionStream("gzip")));

async function unpack(context: Context, found: Manifest): Promise<Release> {
  let data = bytes(atob(found["data"].release));
  if (data[0] === 0x1f && data[1] === 0x8b)
    data = new Uint8Array(await through(context, data, new DecompressionStream("gzip")));
  return JSON.parse(new TextDecoder().decode(data));
}

export class ApiFailure {
  readonly code: number;
  readonly reason: string;
  readonly message: string;
  constructor(code: number, reason: string, message: string) {
    this.code = code;
    this.reason = reason;
    this.message = message;
  }
}

/** One request to the API server with the user's token. */
export async function api(
  context: Context,
  method: string,
  uri: string,
  body?: object,
): Promise<Json> {
  const headers: Record<string, string> = { authorization: `Bearer ${context.user}` };
  if (body)
    headers["content-type"] =
      method === "PATCH" ? "application/merge-patch+json" : "application/json";
  const asked = context.cluster.request(method, uri, headers, body ? JSON.stringify(body) : "");
  const reply = await computing(context.timers, asked);
  const parsed = JSON.parse((await reply.body.next()) ?? "{}");
  if (reply.status >= 400) throw new ApiFailure(reply.status, parsed.reason, parsed.message);
  return parsed;
}

class Failure {
  readonly message: string;
  constructor(message: string) {
    this.message = message;
  }
}

const secrets = (namespace: string | null): string =>
  namespace === null ? "/api/v1/secrets" : `/api/v1/namespaces/${namespace}/secrets`;

/** All revisions, oldest first; of all releases without `name`. */
async function releases(context: Context, namespace: string | null, name?: string) {
  const selector = encodeURIComponent(`owner=helm${name ? `,name=${name}` : ""}`);
  let found: Manifest[];
  try {
    found = (await api(context, "GET", `${secrets(namespace)}?labelSelector=${selector}`)).items;
  } catch (error) {
    if (!(error instanceof ApiFailure)) throw error;
    throw new Failure(`list: failed to list: ${error.message}`);
  }
  const all = await Promise.all(found.map((f: Manifest) => unpack(context, f)));
  return all.toSorted((a, b) => a.version - b.version);
}

const SCALAR = /^(?!(true|false|null|yes|no|~)$)[A-Za-z_/][\w ./@-]*(?<! )$/;

function yaml(value: Json, indent = ""): string {
  const scalar = (v: Json): string => {
    if (Array.isArray(v)) return "[]";
    if (v !== null && typeof v === "object") return "{}";
    if (typeof v !== "string") return String(v);
    return SCALAR.test(v) ? v : JSON.stringify(v);
  };
  const nested = (v: Json): boolean =>
    v !== null && typeof v === "object" && Object.keys(v).length > 0;
  if (!nested(value)) return `${indent}${scalar(value)}\n`;
  if (Array.isArray(value))
    return value
      .map((v) =>
        nested(v)
          ? `${indent}- ${yaml(v, `${indent}  `).slice(indent.length + 2)}`
          : `${indent}- ${scalar(v)}\n`,
      )
      .join("");
  return Object.entries(value)
    .map(([k, v]) =>
      nested(v)
        ? `${indent}${k}:\n${yaml(v, Array.isArray(v) ? indent : `${indent}  `)}`
        : `${indent}${k}: ${scalar(v)}\n`,
    )
    .join("");
}

const isMap = (v: Json): boolean => v !== null && typeof v === "object" && !Array.isArray(v);

function merge(base: Json, over: Json): Json {
  const out: Json = { ...base };
  for (const [k, v] of Object.entries(over ?? {}))
    out[k] = isMap(v) && isMap(out[k]) ? merge(out[k], v) : v;
  return out;
}

/** The merge patch that brings the live object from `old` to `next`, as far as the chart cares. */
function difference(old: Json, next: Json): Json {
  const out: Json = {};
  for (const k of Object.keys(old)) if (!(k in next)) out[k] = null;
  for (const [k, v] of Object.entries(next))
    out[k] = isMap(v) && isMap(old[k]) ? difference(old[k], v) : v;
  return out;
}

function setValue(config: Json, assignment: string): void {
  const [, path, text] = /^([^=]+)=(.*)$/s.exec(assignment) ?? [];
  if (!path) throw new Failure(`failed parsing --set data: key "${assignment}" has no value`);
  const keys = path.split(".");
  const last = keys.pop()!;
  let at = config;
  for (const key of keys) at = isMap(at[key]) ? at[key] : (at[key] = {});
  at[last] = /^(true|false|null|-?(0|[1-9]\d*))$/.test(text!) ? JSON.parse(text!) : text;
}

const documents = (text: string): string[] =>
  text.split(/^---.*$/m).filter((part) => part.trim() !== "");

function render(release: Release, values: Json): Json[] {
  const { templates, metadata } = release.chart;
  if (templates.length === 0) throw new Failure(`chart ${metadata.name} has no templates`);
  return templates.flatMap(({ name, data }) => {
    const where = `${metadata.name}/${name}`;
    const text = new TextDecoder()
      .decode(bytes(data))
      .replace(/\{\{(.*?)\}\}/g, (all, inside: string) => {
        const expression = inside.trim();
        if (expression === ".Release.Name") return release.name;
        if (expression === ".Release.Namespace") return release.namespace;
        const path = /^\.Values((\.\w+)+)$/.exec(expression)?.[1];
        if (!path)
          throw new Failure(`parse error at (${where}): function or action not supported: ${all}`);
        let at = values;
        for (const key of path.slice(1).split(".")) at = at?.[key];
        if (at === undefined || at === null) return "";
        return typeof at === "object" ? JSON.stringify(at) : String(at);
      });
    return documents(text).map((document) => {
      try {
        const object = JSON.parse(document);
        if (object?.kind && object.apiVersion && object.metadata?.name) return object;
      } catch (error) {
        throw new Failure(`YAML parse error on ${where}: ${(error as Error).message}`);
      }
      throw new Failure(`YAML parse error on ${where}: not a Kubernetes object`);
    });
  });
}

const CLUSTER_WIDE = new Set([
  "Namespace",
  "ClusterRole",
  "ClusterRoleBinding",
  "PriorityClass",
  "StorageClass",
  "IngressClass",
  "PersistentVolume",
  "CustomResourceDefinition",
]);

/** The collection that an object lives in, and its name there. */
function location(context: Context, object: Manifest, release: Release) {
  const { apiVersion, kind, metadata } = object;
  const custom = context.cluster
    .list("customresourcedefinition")
    .find((c) => c["spec"].names.kind === kind && apiVersion.startsWith(`${c["spec"].group}/`));
  const lower = kind.toLowerCase();
  const plural: string =
    custom?.["spec"].names.plural ??
    (kind === "Endpoints"
      ? lower
      : lower.endsWith("s")
        ? `${lower}es`
        : lower.endsWith("y")
          ? `${lower.slice(0, -1)}ies`
          : `${lower}s`);
  const wide = custom ? custom["spec"].scope === "Cluster" : CLUSTER_WIDE.has(kind);
  const root = apiVersion.includes("/") ? `/apis/${apiVersion}` : `/api/${apiVersion}`;
  const scope = wide ? "" : `/namespaces/${metadata.namespace ?? release.namespace}`;
  const collection = `${root}${scope}/${plural}`;
  return { collection, one: `${collection}/${metadata.name}` };
}

async function deploy(context: Context, release: Release, old: Json[], next: Json[]) {
  const before = new Map(old.map((o) => [location(context, o, release).one, o]));
  for (const object of next) {
    const { collection, one } = location(context, object, release);
    const previous = before.get(one);
    before.delete(one);
    try {
      await api(context, "GET", one);
    } catch (error) {
      if (!(error instanceof ApiFailure) || error.code !== 404) throw error;
      await api(context, "POST", collection, object);
      continue;
    }
    await api(context, "PATCH", one, difference(previous ?? {}, object));
  }
  for (const gone of before.keys()) {
    try {
      await api(context, "DELETE", gone);
    } catch (error) {
      if (!(error instanceof ApiFailure) || error.code !== 404) throw error;
    }
  }
}

const update = async (context: Context, r: Release) =>
  api(context, "PATCH", `${secrets(r.namespace)}/${secretName(r)}`, {
    metadata: { labels: labels(r) },
    data: { release: btoa(await packed(context, r)) },
  });

/** Writes the next revision, then changes the cluster to match it. */
async function revise(
  context: Context,
  history: Release[],
  next: Omit<Release, "version" | "info" | "manifest">,
  objects: () => Json[],
  pending: string,
  done: string,
) {
  const deployed = history.filter((r) => r.info.status === "deployed");
  const current = deployed.at(-1) ?? history.at(-1)!;
  const made = objects();
  const release: Release = {
    ...next,
    version: history.at(-1)!.version + 1,
    info: { status: pending, description: "Preparing", last_deployed: iso(context.cluster.now) },
    manifest: made.map((o) => `${JSON.stringify(o)}\n`).join("---\n"),
  };
  await api(
    context,
    "POST",
    secrets(release.namespace),
    secret(release, await packed(context, release)),
  );
  try {
    await deploy(
      context,
      release,
      documents(current.manifest).map((d) => JSON.parse(d)),
      made,
    );
  } catch (error) {
    if (!(error instanceof ApiFailure)) throw error;
    release.info = { ...release.info, status: "failed", description: error.message };
    await update(context, release);
    throw new Failure(error.message);
  }
  for (const old of deployed) {
    old.info.status = "superseded";
    await update(context, old);
  }
  release.info = { ...release.info, status: "deployed", description: done };
  await update(context, release);
}

const WEEKDAYS = "Sun Mon Tue Wed Thu Fri Sat".split(" ");
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** `Mon Jan _2 15:04:05 2006`. */
function ansic(timestamp: string): string {
  const d = new Date(timestamp);
  const day = String(d.getUTCDate()).padStart(2);
  return `${WEEKDAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${day} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()}`;
}

function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows.map((r) => `${r.map((c, i) => c.padEnd(widths[i]!)).join("\t")}\n`).join("");
}

const chartName = (r: Release): string => `${r.chart.metadata.name}-${r.chart.metadata.version}`;

/** The flags of each command; true for those that take a value. */
const FLAGS: Record<string, Record<string, boolean>> = {
  list: { "-A": false, "--all-namespaces": false },
  history: {},
  status: {},
  get: { "-a": false, "--all": false },
  rollback: {},
  upgrade: { "--set": true, "--reuse-values": false },
};

async function run(args: string[], context: Context): Promise<void> {
  const [word = "", ...rest] = args;
  const command = word === "ls" ? "list" : word;
  const known = FLAGS[command];
  if (!known) throw new Failure(`unknown command "${word}" for "helm"`);
  const flags = new Set<string>();
  const words: string[] = [];
  const sets: string[] = [];
  const home = context.env["HOME"] ?? "";
  const config = context.file(context.env["KUBECONFIG"] || `${home}/.kube/config`);
  let namespace =
    context.env["HELM_NAMESPACE"] || /namespace:\s*([\w-]+)/.exec(config ?? "")?.[1] || "default";
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    const [, name = arg, inline] = /^(--[\w-]+)=(.*)$/s.exec(arg) ?? [];
    const value = () => inline ?? rest[++i] ?? "";
    if (!arg.startsWith("-")) words.push(arg);
    else if (name === "-n" || name === "--namespace") namespace = value();
    else if (!(name in known))
      throw new Failure(`unknown ${name.startsWith("--") ? "flag: " : "shorthand flag: "}${name}`);
    else if (known[name]) sets.push(...value().split(","));
    else flags.add(name);
  }
  const print = (text: string) => context.write(1, text);

  if (command === "list") {
    const all = flags.has("-A") || flags.has("--all-namespaces");
    const latest = new Map<string, Release>();
    for (const r of await releases(context, all ? null : namespace))
      latest.set(`${r.namespace}/${r.name}`, r);
    const rows = [...latest.keys()].toSorted().map((key) => {
      const r = latest.get(key)!;
      const updated = new Date(r.info.last_deployed).toISOString().replace("T", " ").slice(0, 19);
      return [
        r.name,
        r.namespace,
        String(r.version),
        `${updated}.000000000 +0000 UTC`,
        r.info.status,
        chartName(r),
        r.chart.metadata.appVersion ?? "",
      ];
    });
    print(
      table([
        ["NAME", "NAMESPACE", "REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION"],
        ...rows,
      ]),
    );
    return;
  }

  const what = command === "get" ? words.shift() : undefined;
  if (command === "get" && what !== "values" && what !== "manifest")
    throw new Failure(`unknown command "${what ?? ""}" for "helm get"`);
  const [name, second, ...extra] = words;
  const two = command === "rollback" || command === "upgrade";
  if (
    !name ||
    extra.length > 0 ||
    (!two && second !== undefined) ||
    (command === "upgrade" && !second)
  )
    throw new Failure(`"helm ${command}" got the wrong number of arguments`);
  const history = await releases(context, namespace, name);
  const last = history.at(-1);
  if (!last) {
    if (command === "upgrade") throw new Failure(`"${name}" has no deployed releases`);
    throw new Failure("release: not found");
  }

  if (command === "history") {
    print(
      table([
        ["REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION", "DESCRIPTION"],
        ...history.map((r) => [
          String(r.version),
          ansic(r.info.last_deployed),
          r.info.status,
          chartName(r),
          r.chart.metadata.appVersion ?? "",
          r.info.description,
        ]),
      ]),
    );
  } else if (command === "status") {
    print(
      `NAME: ${last.name}\nLAST DEPLOYED: ${ansic(last.info.last_deployed)}\nNAMESPACE: ${last.namespace}\nSTATUS: ${last.info.status}\nREVISION: ${last.version}\nTEST SUITE: None\n`,
    );
  } else if (what === "values") {
    const all = flags.has("-a") || flags.has("--all");
    const values = all ? merge(last.chart.values, last.config) : last.config;
    const empty = !values || Object.keys(values).length === 0;
    print(`${all ? "COMPUTED" : "USER-SUPPLIED"} VALUES:\n${empty ? "null\n" : yaml(values)}`);
  } else if (what === "manifest") {
    print(
      documents(last.manifest)
        .map((d) => `---\n${yaml(JSON.parse(d))}`)
        .join(""),
    );
  } else if (command === "rollback") {
    const wanted = second === undefined ? last.version - 1 : Number(second);
    const target = history.find((r) => r.version === wanted);
    if (!target) throw new Failure(`release has no ${second ?? wanted} version`);
    await revise(
      context,
      history,
      target,
      () => documents(target.manifest).map((d) => JSON.parse(d)),
      "pending-rollback",
      `Rollback to ${wanted}`,
    );
    print("Rollback was a success! Happy Helming!\n");
  } else {
    try {
      const chart = second!.replace(/\/$/, "").split("/").at(-1);
      if (chart !== last.chart.metadata.name && chart !== chartName(last))
        throw new Failure(`path "${second}" not found`);
      const given: Json = {};
      for (const assignment of sets) setValue(given, assignment);
      const reuse = flags.has("--reuse-values") || sets.length === 0;
      const next = { ...last, config: reuse ? merge(last.config, given) : given };
      await revise(
        context,
        history,
        next,
        () => render(next, merge(next.chart.values, next.config)),
        "pending-upgrade",
        "Upgrade complete",
      );
    } catch (error) {
      if (!(error instanceof Failure) && !(error instanceof ApiFailure)) throw error;
      throw new Failure(`UPGRADE FAILED: ${error.message}`);
    }
    print(`Release "${name}" has been upgraded. Happy Helming!\n`);
  }
}

export const helm: Builtin = async (args, context) => {
  try {
    await run(args, context);
    return 0;
  } catch (error) {
    if (!(error instanceof Failure) && !(error instanceof ApiFailure)) throw error;
    context.write(2, `Error: ${error.message}\n`);
    return 1;
  }
};
