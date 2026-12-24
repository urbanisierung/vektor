/** The `argocd` CLI, on the Application objects themselves. */
import type { Builtin, Context } from "../types";
import { api, ApiFailure } from "./helm";
import { pause } from "./sleep";

// Applications are custom objects.
// oxlint-disable-next-line typescript/no-explicit-any
type Json = any;

const APPS = "/apis/argoproj.io/v1alpha1/namespaces/argocd/applications";

class Failure {
  readonly code: string;
  readonly message: string;
  constructor(code: string, message: string) {
    this.code = code;
    this.message = message;
  }
}

const CODES: Record<number, string> = {
  401: "Unauthenticated",
  403: "PermissionDenied",
  404: "NotFound",
  409: "FailedPrecondition",
  422: "InvalidArgument",
};

/** Columns two spaces apart. */
function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows
    .map(
      (r) =>
        `${r
          .map((c, i) => c.padEnd(widths[i]!))
          .join("  ")
          .trimEnd()}\n`,
    )
    .join("");
}

const sources = (app: Json): Json => app.spec.source ?? app.spec.sources?.[0] ?? {};
const policy = (app: Json): string => {
  const automated = app.spec.syncPolicy?.automated;
  return !automated ? "Manual" : automated.prune ? "Auto-Prune" : "Auto";
};
const server = (app: Json): string =>
  app.spec.destination?.server ?? app.spec.destination?.name ?? "";

function list(apps: Json[]): string {
  return table([
    [
      "NAME",
      "CLUSTER",
      "NAMESPACE",
      "PROJECT",
      "STATUS",
      "HEALTH",
      "SYNCPOLICY",
      "CONDITIONS",
      "REPO",
      "PATH",
      "TARGET",
    ],
    ...apps.map((a) => [
      `argocd/${a.metadata.name}`,
      server(a),
      a.spec.destination?.namespace ?? "",
      a.spec.project ?? "default",
      a.status?.sync?.status ?? "Unknown",
      a.status?.health?.status ?? "Unknown",
      policy(a),
      a.status?.conditions?.map((c: Json) => c.type).join(",") || "<none>",
      sources(a).repoURL ?? "",
      sources(a).path ?? sources(a).chart ?? "",
      sources(a).targetRevision ?? "",
    ]),
  ]);
}

const line = ([k, v]: [string, string]) => `${`${k}:`.padEnd(20)}${v}\n`;

function get(app: Json): string {
  const source = sources(app);
  const status = app.status ?? {};
  const fields: [string, string][] = [
    ["Name", `argocd/${app.metadata.name}`],
    ["Project", app.spec.project ?? "default"],
    ["Server", server(app)],
    ["Namespace", app.spec.destination?.namespace ?? ""],
  ];
  let out = fields.map(line).join("");
  out += `Source:\n- Repo:             ${source.repoURL ?? ""}\n  Target:           ${source.targetRevision ?? ""}\n  Path:             ${source.path ?? source.chart ?? ""}\n`;
  for (const p of source.helm?.parameters ?? [])
    out += `  Parameter:        ${p.name}=${p.value}\n`;
  const revision = status.sync?.revision ? ` (${String(status.sync.revision).slice(0, 7)})` : "";
  out += line(["Sync Policy", policy(app) === "Manual" ? "Manual" : "Automated"]);
  out += line([
    "Sync Status",
    `${status.sync?.status ?? "Unknown"}${source.targetRevision ? ` from ${source.targetRevision}` : ""}${revision}`,
  ]);
  out += line(["Health Status", status.health?.status ?? "Unknown"]);
  if (status.operationState)
    out += `\nOperation:          Sync\nPhase:              ${status.operationState.phase ?? ""}\nMessage:            ${status.operationState.message ?? ""}\n`;
  if (status.conditions?.length)
    out += `\n${table([["CONDITION", "MESSAGE", "LAST TRANSITION"], ...status.conditions.map((c: Json) => [c.type, c.message ?? "", c.lastTransitionTime ?? ""])])}`;
  if (status.resources?.length)
    out += `\n${table([
      ["GROUP", "KIND", "NAMESPACE", "NAME", "STATUS", "HEALTH", "MESSAGE"],
      ...status.resources.map((r: Json) => [
        r.group ?? "",
        r.kind,
        r.namespace ?? "",
        r.name,
        r.status ?? "",
        r.health?.status ?? "",
        r.health?.message ?? "",
      ]),
    ])}`;
  return out;
}

function history(app: Json): string {
  const rows = (app.status?.history ?? []).map((h: Json) => [
    String(h.id),
    `${String(h.deployedAt).replace("T", " ").replace("Z", "")} +0000 UTC`,
    `${sources(app).targetRevision ?? "HEAD"} (${String(h.revision).slice(0, 7)})`,
  ]);
  return `SOURCE  ${sources(app).repoURL ?? ""}\n${table([["ID", "DATE", "REVISION"], ...rows])}`;
}

const SYNC_POLICIES: Record<string, object | null> = {
  auto: {},
  automated: {},
  automatic: {},
  none: null,
  manual: null,
};

/** Looks every half second until the controller has done it. For ever without one, or Ctrl-C. */
async function until(context: Context, uri: string, done: (app: Json) => boolean): Promise<Json> {
  for (;;) {
    const app = await api(context, "GET", uri);
    if (done(app)) return app;
    if (!(await pause(0.5, context.signal))) throw new Failure("Canceled", "context canceled");
  }
}

async function run(args: string[], context: Context): Promise<number> {
  const flags = new Set<string>();
  const values: [string, string][] = [];
  const words: string[] = [];
  const valued = ["--sync-policy", "-p", "--parameter", "--revision", "--username", "--password"];
  const bare = [
    "--insecure",
    "--core",
    "--sso",
    "--grpc-web",
    "--prune",
    "--auto-prune",
    "--async",
    "--refresh",
    "--hard-refresh",
  ];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const [, name = arg, inline] = /^(--[\w-]+)=(.*)$/s.exec(arg) ?? [];
    if (!arg.startsWith("-")) words.push(arg);
    else if (valued.includes(name)) values.push([name, inline ?? args[++i] ?? ""]);
    else if (bare.includes(name)) flags.add(name);
    else throw new Failure("", `unknown flag: ${name}`);
  }
  const value = (name: string) => values.findLast(([n]) => n === name)?.[1];
  const print = (text: string) => context.write(1, text);
  const [group, verb, given] = words;

  if (group === "login") {
    if (!verb) throw new Failure("", "argocd login SERVER: which server?");
    print(
      `'${value("--username") ?? context.user}:login' logged in successfully\nContext '${verb}' updated\n`,
    );
    return 0;
  }
  if (group !== "app" || !["list", "get", "sync", "diff", "set", "history"].includes(verb ?? ""))
    throw new Failure("", `unknown command "${words.slice(0, 2).join(" ")}" for "argocd"`);
  if (verb === "list") {
    print(list((await api(context, "GET", APPS)).items));
    return 0;
  }
  if (!given) throw new Failure("", `argocd app ${verb} APPNAME: which application?`);
  const uri = `${APPS}/${given.replace(/^argocd\//, "")}`;
  let app = await api(context, "GET", uri);

  if (verb === "get" && (flags.has("--refresh") || flags.has("--hard-refresh"))) {
    const how = flags.has("--hard-refresh") ? "hard" : "normal";
    await api(context, "PATCH", uri, {
      metadata: { annotations: { "argocd.argoproj.io/refresh": how } },
    });
    // The controller takes the annotation away when it has looked.
    app = await until(context, uri, (a) => !a.metadata.annotations?.["argocd.argoproj.io/refresh"]);
  }
  if (verb === "get") print(get(app));
  else if (verb === "history") print(history(app));
  else if (verb === "diff") {
    const off = (app.status?.resources ?? []).filter((r: Json) => r.status === "OutOfSync");
    for (const r of off) {
      const type = r.group ? `${r.group}/${r.kind}` : r.kind;
      print(`\n===== ${type} ${r.namespace ?? ""}/${r.name} ======\nOutOfSync`);
      if (r.requiresPruning) print(" (requires pruning)");
      if (r.health?.message) print(`: ${r.health.message}`);
      print("\n");
    }
    return off.length > 0 ? 1 : 0;
  } else if (verb === "sync") {
    if (app.operation)
      throw new Failure("FailedPrecondition", "another operation is already in progress");
    const revision = value("--revision") ?? sources(app).targetRevision ?? "HEAD";
    const sync = { revision, ...(flags.has("--prune") && { prune: true }) };
    await api(context, "PATCH", uri, {
      operation: { initiatedBy: { username: context.user }, sync },
    });
    if (flags.has("--async")) return 0;
    const done = await until(context, uri, (a) => !a.operation);
    print(get(done));
    const phase = done.status?.operationState?.phase;
    if (phase !== "Succeeded")
      throw new Failure("", `Operation has completed with phase: ${phase}`);
  } else {
    const spec: Json = {};
    const wanted = value("--sync-policy");
    if (wanted !== undefined) {
      const automated = SYNC_POLICIES[wanted];
      if (automated === undefined) throw new Failure("", `Invalid sync-policy: ${wanted}`);
      spec.syncPolicy = {
        automated: automated && (flags.has("--auto-prune") ? { prune: true } : automated),
      };
    }
    const source: Json = {};
    const revision = value("--revision");
    if (revision !== undefined) source.targetRevision = revision;
    const parameters = values.filter(([n]) => n === "-p" || n === "--parameter");
    if (parameters.length > 0) {
      const all = new Map<string, string>(
        (sources(app).helm?.parameters ?? []).map((p: Json) => [p.name, p.value]),
      );
      for (const [, text] of parameters) {
        const [, name, v] = /^([^=]+)=(.*)$/s.exec(text) ?? [];
        if (!name) throw new Failure("", `Expected parameter of the form: param=value: ${text}`);
        all.set(name, v!);
      }
      source.helm = { parameters: [...all].map(([name, v]) => ({ name, value: v })) };
    }
    if (Object.keys(source).length > 0) spec.source = source;
    if (Object.keys(spec).length === 0)
      throw new Failure("", "Please set at least one option to update");
    await api(context, "PATCH", uri, { spec });
  }
  return 0;
}

export const argocd: Builtin = async (args, context) => {
  try {
    return await run(args, context);
  } catch (error) {
    if (!(error instanceof Failure) && !(error instanceof ApiFailure)) throw error;
    const code = error instanceof Failure ? error.code : (CODES[error.code] ?? "Unknown");
    const text = code ? `rpc error: code = ${code} desc = ${error.message}` : error.message;
    context.write(2, `FATA[0000] ${text}\n`);
    return 20;
  }
};
