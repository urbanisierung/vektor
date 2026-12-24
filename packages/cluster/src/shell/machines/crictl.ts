/** `crictl`: what containerd runs on this machine, whether there is an API server or not. */
import type { HostContainer, NodeHost } from "../../api";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import type { Builtin, Context } from "../types";
import { nodeOf, stopped } from "./node";

const id = (text: string, length = 13): string => {
  let out = "";
  for (let i = 0; out.length < length; i++)
    out += hash(`${i}/${text}`).toString(16).padStart(8, "0");
  return out.slice(0, length);
};

const ago = (context: Context, at: number): string => {
  const s = Math.max(0, Math.round(context.cluster.now - at));
  const [n, unit] =
    s < 60
      ? [s, "second"]
      : s < 3600
        ? [Math.floor(s / 60), "minute"]
        : s < 48 * 3600
          ? [Math.floor(s / 3600), "hour"]
          : [Math.floor(s / 86400), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
};

/** A cell is at least 20 wide, with three spaces to the next. */
const columns = (rows: string[][]): string => {
  const widths = rows[0]!.map((_, i) => Math.max(17, ...rows.map((r) => r[i]!.length)) + 3);
  return rows
    .map((r) => `${r.map((c, i) => (i < r.length - 1 ? c.padEnd(widths[i]!) : c)).join("")}\n`)
    .join("");
};

const tag = (image: string): [string, string] => {
  const at = image.lastIndexOf(":");
  return at > image.lastIndexOf("/")
    ? [image.slice(0, at), image.slice(at + 1)]
    : [image, "latest"];
};

/** Flags of each command, by their long name: whether they take a value. */
const FLAGS: Record<string, Record<string, boolean>> = {
  ps: { all: false, quiet: false, name: true, state: true, pod: true },
  pods: { quiet: false, name: true, namespace: true },
  logs: { tail: true, previous: false },
  inspect: { output: true },
  images: { quiet: false },
  rm: { force: false, all: false },
  stop: { timeout: true },
};
const SHORT: Record<string, string> = {
  a: "all",
  q: "quiet",
  p: "previous",
  f: "force",
  o: "output",
  t: "timeout",
};

type Options = Record<string, string>;
function parse(command: string, args: string[]): { words: string[]; options: Options } | string {
  const words: string[] = [];
  const options: Options = {};
  for (let i = 0; i < args.length; i++) {
    const [, given, inline] = /^--?([\w-]+)(?:=(.*))?$/.exec(args[i]!) ?? [];
    if (given === undefined) {
      words.push(args[i]!);
      continue;
    }
    const name = command === "ps" && given === "p" ? "pod" : (SHORT[given] ?? given);
    const takes = FLAGS[command]![name];
    if (takes === undefined) return `flag provided but not defined: -${given}`;
    const value = inline ?? (takes ? args[++i] : "true");
    if (value === undefined) return `flag needs an argument: -${given}`;
    options[name] = value;
  }
  return { words, options };
}

const [namespaceOf, nameOf] = [0, 2].map(
  (part) =>
    (c: HostContainer): string =>
      c.pod.split("/")[part]!,
) as [(c: HostContainer) => string, (c: HostContainer) => string];

function inspect(c: HostContainer, now: number): string {
  const running = c.state === "Running";
  const status = {
    id: c.id,
    metadata: { attempt: c.attempt, name: c.name },
    state: running ? "CONTAINER_RUNNING" : "CONTAINER_EXITED",
    createdAt: iso(c.startedAt),
    startedAt: iso(c.startedAt),
    ...(!running && { finishedAt: iso(Math.max(c.startedAt, now)) }),
    exitCode: c.exitCode ?? 0,
    reason: running ? "" : c.exitCode ? "Error" : "Completed",
    image: { image: c.image },
    labels: {
      "io.kubernetes.container.name": c.name,
      "io.kubernetes.pod.name": nameOf(c),
      "io.kubernetes.pod.namespace": namespaceOf(c),
    },
  };
  return `${JSON.stringify({ status }, null, 2)}\n`;
}

const quiet = (ids: string[]): string => ids.map((i) => `${i}\n`).join("");

const like = (wanted: string | undefined, text: string): boolean =>
  wanted === undefined || new RegExp(wanted).test(text);

function table(command: string, all: HostContainer[], o: Options, context: Context): string {
  if (command === "ps") {
    const shown = all.filter(
      (c) =>
        (o["state"] ? c.state.toLowerCase() === o["state"].toLowerCase() : true) &&
        (o["all"] || o["state"] || c.state === "Running") &&
        like(o["name"], c.name) &&
        c.podId.startsWith(o["pod"] ?? ""),
    );
    if (o["quiet"]) return quiet(shown.map((c) => c.id));
    return columns([
      ["CONTAINER", "IMAGE", "CREATED", "STATE", "NAME", "ATTEMPT", "POD ID", "POD", "NAMESPACE"],
      ...shown.map((c) => [
        c.id.slice(0, 13),
        id(c.image),
        ago(context, c.startedAt),
        c.state,
        c.name,
        String(c.attempt),
        c.podId.slice(0, 13),
        nameOf(c),
        namespaceOf(c),
      ]),
    ]);
  }
  if (command === "images") {
    const images = [...new Set(all.map((c) => c.image))].toSorted();
    if (o["quiet"]) return quiet(images.map((i) => id(i, 64)));
    return columns([
      ["IMAGE", "TAG", "IMAGE ID", "SIZE"],
      ...images.map((i) => [...tag(i), id(i), `${20 + (hash(i) % 300)}MB`]),
    ]);
  }
  const pods = [...Map.groupBy(all, (c) => c.podId).values()].filter(
    ([c]) => like(o["name"], nameOf(c!)) && (o["namespace"] ?? namespaceOf(c!)) === namespaceOf(c!),
  );
  if (o["quiet"]) return quiet(pods.map(([c]) => c!.podId));
  return columns([
    ["POD ID", "CREATED", "STATE", "NAME", "NAMESPACE", "ATTEMPT", "RUNTIME"],
    ...pods.map((group) => {
      const [c] = group;
      const phase = context.cluster.get(c!.pod)?.["status"]?.phase;
      return [
        c!.podId.slice(0, 13),
        ago(context, Math.min(...group.map((g) => g.startedAt))),
        /Succeeded|Failed/.test(phase) ? "NotReady" : "Ready",
        nameOf(c!),
        namespaceOf(c!),
        "0",
        "(default)",
      ];
    }),
  ]);
}

export function crictl(): Builtin {
  const removed = new Set<string>();

  /** What is done with one container; the text of the error when it cannot be. */
  function act(
    command: string,
    c: HostContainer,
    o: Options,
    { wanted, host, context }: { wanted: string; host: NodeHost; context: Context },
  ): string | undefined {
    if (command === "rm") {
      if (c.state === "Running" && !o["force"])
        return `removing the container "${wanted}": rpc error: code = Unknown desc = failed to remove container "${c.id}": container is still running`;
      if (c.state === "Running") host.stop?.(c.id);
      removed.add(c.id);
      context.write(1, `${wanted}\n`);
    } else if (command === "stop") {
      host.stop?.(c.id);
      context.write(1, `${wanted}\n`);
    } else if (command === "inspect") context.write(1, inspect(c, context.cluster.now));
    else {
      const tail = o["tail"] === undefined ? -1 : Number(o["tail"]);
      if (!Number.isInteger(tail))
        return `invalid value "${o["tail"]}" for flag -tail: parse error`;
      const lines = tail < 0 ? c.log : c.log.slice(Math.max(0, c.log.length - tail));
      context.write(1, lines.map((l) => `${l}\n`).join(""));
    }
    return undefined;
  }

  return ([command = "", ...args], context) => {
    const fatal = (text: string): number => {
      context.write(2, `FATA[0000] ${text}\n`);
      return 1;
    };
    if (!Object.hasOwn(FLAGS, command))
      return fatal(command ? `No help topic for '${command}'` : "No command given");
    const host = context.cluster.host(nodeOf(context));
    if (!host || stopped(context, "containerd"))
      return fatal(
        'validate service connection: validate CRI v1 runtime API for endpoint "unix:///run/containerd/containerd.sock": rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: connection refused"',
      );
    const parsed = parse(command, args);
    if (typeof parsed === "string") return fatal(parsed);
    const { words, options } = parsed;
    const all = host.containers().filter((c) => !removed.has(c.id));
    if (/^(ps|pods|images)$/.test(command)) {
      context.write(1, table(command, all, options, context));
      return 0;
    }
    if (words.length === 0) return fatal("ID cannot be empty");
    let code = 0;
    for (const wanted of words) {
      let found = all.find((c) => c.id.startsWith(wanted));
      if (found && options["previous"])
        found = all.find(
          (c) => c.pod === found!.pod && c.name === found!.name && c.state === "Exited",
        );
      const why = found
        ? act(command, found, options, { wanted, host, context })
        : `rpc error: code = NotFound desc = an error occurred when try to find container "${wanted}": not found`;
      if (why) code = fatal(why);
    }
    return code;
  };
}
