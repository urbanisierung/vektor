/** What runs on a node, seen from the node itself: the one in $NODE. */
import type { Manifest } from "../../api";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import type { Builtin, Context } from "../types";

interface State {
  running?: { startedAt: string };
  waiting?: { reason: string; message?: string };
  terminated?: { reason?: string; exitCode: number; startedAt?: string; finishedAt?: string };
}
interface Status {
  name: string;
  image: string;
  restartCount: number;
  state?: State;
  lastState?: State;
}

const nodeOf = (context: Context): string => context.env["NODE"] ?? "control-1";

const id = (text: string, length = 13): string => {
  let out = "";
  for (let i = 0; out.length < length; i++)
    out += hash(`${i}/${text}`).toString(16).padStart(8, "0");
  return out.slice(0, length);
};

const annotation = (unit: string) => `hyperloaf.example/${unit}`;

const stopped = (context: Context, unit: string): boolean =>
  context.cluster.get(`node/${nodeOf(context)}`)?.metadata.annotations?.[annotation(unit)] ===
  "stopped";

const podsOf = (context: Context): Manifest[] =>
  context.cluster.list("pod").filter((p) => p["spec"].nodeName === nodeOf(context));

interface Container {
  id: string;
  pod: Manifest;
  status: Status;
  state: State;
  attempt: number;
}

/** Those that run or wait, and the one before the last restart. */
function containersOf(context: Context): Container[] {
  return podsOf(context).flatMap((pod) =>
    ((pod["status"]?.containerStatuses ?? []) as Status[]).flatMap((status) =>
      [
        { state: status.state, attempt: status.restartCount },
        { state: status.lastState, attempt: status.restartCount - 1 },
      ].flatMap(({ state, attempt }) =>
        state?.running || state?.terminated
          ? [
              {
                id: id(`${pod.metadata["uid"]}/${status.name}/${attempt}`, 64),
                pod,
                status,
                state,
                attempt,
              },
            ]
          : [],
      ),
    ),
  );
}

const ago = (context: Context, time: string | undefined): string => {
  const s = Math.max(
    0,
    Math.round((Date.parse(iso(context.cluster.now)) - Date.parse(time ?? "")) / 1000),
  );
  if (!(s >= 0)) return "N/A";
  const [n, unit] =
    s < 60
      ? [s, "second"]
      : s < 3600
        ? [Math.floor(s / 60), "minute"]
        : [Math.floor(s / 3600), "hour"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
};

function columns(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows
    .map(
      (r) =>
        `${r
          .map((c, i) => c.padEnd(widths[i]!))
          .join("   ")
          .trimEnd()}\n`,
    )
    .join("");
}

const tag = (image: string): [string, string] => {
  const at = image.lastIndexOf(":");
  return at > image.lastIndexOf("/")
    ? [image.slice(0, at), image.slice(at + 1)]
    : [image, "latest"];
};

export function crictl(): Builtin {
  const removed = new Set<string>();
  return ([command = "", ...args], context) => {
    const fatal = (text: string) => {
      context.write(2, `FATA[0000] ${text}\n`);
      return 1;
    };
    if (!["ps", "pods", "logs", "inspect", "images", "rm"].includes(command))
      return fatal(command ? `No help topic for '${command}'` : "No command given");
    if (stopped(context, "containerd"))
      return fatal(
        'validate service connection: validate CRI v1 runtime API for endpoint "unix:///run/containerd/containerd.sock": rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: connection refused"',
      );
    const all = containersOf(context).filter((c) => !removed.has(c.id));
    const flags = args.filter((a) => a.startsWith("-"));
    const rest = args.filter((a) => !a.startsWith("-"));
    const known: Record<string, RegExp> = { ps: /^(-a|--all)$/, logs: /^--tail=\d+$/ };
    const unknown = flags.find((f) => !known[command]?.test(f));
    if (unknown) return fatal(`flag provided but not defined: ${unknown.replace(/^-+/, "-")}`);

    if (command === "ps") {
      const shown = flags.length ? all : all.filter((c) => c.state.running);
      context.write(
        1,
        columns([
          ["CONTAINER", "IMAGE", "CREATED", "STATE", "NAME", "ATTEMPT", "POD ID", "POD"],
          ...shown.map((c) => [
            c.id.slice(0, 13),
            id(c.status.image),
            ago(context, c.state.running?.startedAt ?? c.state.terminated?.startedAt),
            c.state.running ? "Running" : "Exited",
            c.status.name,
            String(c.attempt),
            id(String(c.pod.metadata["uid"])),
            c.pod.metadata.name,
          ]),
        ]),
      );
    } else if (command === "pods") {
      context.write(
        1,
        columns([
          ["POD ID", "CREATED", "STATE", "NAME", "NAMESPACE", "ATTEMPT"],
          ...podsOf(context).map((p) => [
            id(String(p.metadata["uid"])),
            ago(context, p.metadata["creationTimestamp"] as string),
            /Succeeded|Failed/.test(p["status"]?.phase) ? "NotReady" : "Ready",
            p.metadata.name,
            p.metadata.namespace!,
            "0",
          ]),
        ]),
      );
    } else if (command === "images") {
      const images = [...new Set(all.map((c) => c.status.image))].toSorted();
      context.write(
        1,
        columns([
          ["IMAGE", "TAG", "IMAGE ID", "SIZE"],
          ...images.map((i) => [...tag(i), id(i), `${20 + (hash(i) % 300)}MB`]),
        ]),
      );
    } else {
      const [wanted = ""] = rest;
      if (!wanted) return fatal("ID cannot be empty");
      const found = all.find((c) => c.id.startsWith(wanted));
      if (!found)
        return fatal(
          `rpc error: code = NotFound desc = an error occurred when try to find container "${wanted}": not found`,
        );
      const { pod, status, state, attempt } = found;
      if (command === "rm") {
        if (state.running)
          return fatal(
            `removing the container "${wanted}": rpc error: code = Unknown desc = failed to remove container "${found.id}": container is still running`,
          );
        removed.add(found.id);
        context.write(1, `${wanted}\n`);
      } else if (command === "logs") {
        const lines = context.cluster.logs(
          `${pod.metadata.namespace}/pod/${pod.metadata.name}`,
          status.name,
          attempt < status.restartCount,
        );
        const tail = flags.length ? Number(flags[0]!.slice("--tail=".length)) : lines.length;
        context.write(
          1,
          lines
            .slice(Math.max(0, lines.length - tail))
            .map((l) => `${l}\n`)
            .join(""),
        );
      } else {
        const done = state.terminated;
        const info = {
          status: {
            id: found.id,
            metadata: { attempt, name: status.name },
            state: state.running ? "CONTAINER_RUNNING" : "CONTAINER_EXITED",
            startedAt: state.running?.startedAt ?? done?.startedAt,
            finishedAt: done?.finishedAt,
            exitCode: done?.exitCode ?? 0,
            reason: done?.reason ?? "",
            image: { image: status.image },
            labels: {
              "io.kubernetes.container.name": status.name,
              "io.kubernetes.pod.name": pod.metadata.name,
              "io.kubernetes.pod.namespace": pod.metadata.namespace,
            },
          },
        };
        context.write(1, `${JSON.stringify(info, null, 2)}\n`);
      }
    }
    return 0;
  };
}

const UNITS: Record<string, [string, number]> = {
  kubelet: ["kubelet: The Kubernetes Node Agent", 812],
  containerd: ["containerd container runtime", 641],
};

export const systemctl: Builtin = ([command = "", ...args], context) => {
  if (!["status", "start", "stop", "restart"].includes(command)) {
    context.write(2, `Unknown command verb ${command}.\n`);
    return 1;
  }
  const units = args.filter((a) => !a.startsWith("-"));
  if (units.length === 0) {
    context.write(2, "Too few arguments.\n");
    return 1;
  }
  let code = 0;
  for (const given of units) {
    const unit = given.replace(/\.service$/, "");
    const known = UNITS[unit];
    if (!known) {
      context.write(
        2,
        command === "status"
          ? `Unit ${unit}.service could not be found.\n`
          : `Failed to ${command} ${unit}.service: Unit ${unit}.service not found.\n`,
      );
      code = command === "status" ? 4 : 5;
    } else if (command === "status") {
      const down = stopped(context, unit);
      if (down) code = 3;
      context.write(
        1,
        [
          `${down ? "○" : "●"} ${unit}.service - ${known[0]}`,
          `     Loaded: loaded (/usr/lib/systemd/system/${unit}.service; enabled; preset: enabled)`,
          `     Active: ${down ? "inactive (dead)" : `active (running) since Fri ${iso(0).replace("T", " ").replace("Z", " UTC")}`}`,
          ...(down ? [] : [`   Main PID: ${known[1]} (${unit})`]),
          "",
        ].join("\n"),
      );
    } else
      context.cluster.patch(`node/${nodeOf(context)}`, {
        metadata: { annotations: { [annotation(unit)]: command === "stop" ? "stopped" : null } },
      });
  }
  return code;
};

export const journalctl: Builtin = (args, context) => {
  let unit = "";
  let count = Infinity;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const found = /^-([un])(.*)$/.exec(arg);
    if (found?.[1] === "u") unit = (found[2] || (args[++i] ?? "")).replace(/\.service$/, "");
    else if (found) count = Number(found[2] || args[++i]);
    else if (arg !== "--no-pager") {
      context.write(2, `journalctl: unrecognized option '${arg}'\n`);
      return 1;
    }
  }
  const known = UNITS[unit];
  if (!known) {
    context.write(
      unit ? 1 : 2,
      unit ? "-- No entries --\n" : "journalctl: say which: -u kubelet\n",
    );
    return unit ? 0 : 1;
  }
  const node = nodeOf(context);
  const stamp = (time: number) => `Mar 13 ${iso(time).slice(11, 19)} ${node}`;
  const line = (time: number, text: string) => `${stamp(time)} ${unit}[${known[1]}]: ${text}`;
  const lines = [
    `${stamp(0)} systemd[1]: Started ${unit}.service - ${known[0]}.`,
    ...(unit === "kubelet"
      ? podsOf(context).flatMap((p) => {
          const pod = `pod="${p.metadata.namespace}/${p.metadata.name}"`;
          return [
            line(1, `I0313 "SyncLoop ADD" source="api" ${pod}`),
            ...((p["status"]?.containerStatuses ?? []) as Status[])
              .filter((c) => c.state?.waiting)
              .map((c) =>
                line(
                  context.cluster.now,
                  `E0313 "Error syncing pod, skipping" err="${c.state!.waiting!.reason}: container ${c.name}" ${pod}`,
                ),
              ),
          ];
        })
      : [line(1, 'level=info msg="containerd successfully booted in 0.042s"')]),
    ...(stopped(context, unit)
      ? [`${stamp(context.cluster.now)} systemd[1]: Stopped ${unit}.service - ${known[0]}.`]
      : []),
  ];
  context.write(
    1,
    lines
      .slice(Math.max(0, lines.length - count))
      .map((l) => `${l}\n`)
      .join(""),
  );
  return 0;
};

const MEMBER = "8e9e05c52164694d";

export const etcdctl: Builtin = (args, context) => {
  if (nodeOf(context) !== "control-1") {
    context.write(2, "bash: etcdctl: command not found\n");
    return 127;
  }
  let table = false;
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const [, flag, inline] = /^(--?[\w-]+)(?:=(.*))?$/.exec(arg) ?? [];
    if (!flag) words.push(arg);
    else if (flag === "-w" || flag === "--write-out") table = (inline ?? args[++i]) === "table";
    else if (/^--(endpoints|cacert|cert|key)$/.test(flag)) {
      if (inline === undefined) i++;
    } else {
      context.write(2, `Error: unknown flag: ${flag}\n`);
      return 1;
    }
  }
  const node = context.cluster.get("node/control-1");
  const address =
    node?.["status"]?.addresses?.find((a: { type: string }) => a.type === "InternalIP")?.address ??
    "127.0.0.1";
  const show = (head: string[], row: string[]) => {
    if (!table) return context.write(1, `${row.join(", ")}\n`);
    const widths = head.map((h, i) => Math.max(h.length, row[i]!.length));
    const rule = `+${widths.map((w) => "-".repeat(w + 2)).join("+")}+\n`;
    const line = (cells: string[]) =>
      `|${cells.map((c, i) => ` ${c.padStart(widths[i]!)} `).join("|")}|\n`;
    context.write(1, `${rule}${line(head)}${rule}${line(row)}${rule}`);
  };
  const [group = "", verb = "", file] = words;
  const command = `${group} ${verb}`;
  if (command === "endpoint health")
    context.write(
      1,
      "127.0.0.1:2379 is healthy: successfully committed proposal: took = 9.283441ms\n",
    );
  else if (command === "endpoint status") {
    const index = String(1000 + context.cluster.revision);
    show(
      [
        "ENDPOINT",
        "ID",
        "VERSION",
        "DB SIZE",
        "IS LEADER",
        "IS LEARNER",
        "RAFT TERM",
        "RAFT INDEX",
        "RAFT APPLIED INDEX",
        "ERRORS",
      ],
      ["127.0.0.1:2379", MEMBER, "3.5.21", "25 MB", "true", "false", "4", index, index, ""],
    );
  } else if (command === "member list")
    show(
      ["ID", "STATUS", "NAME", "PEER ADDRS", "CLIENT ADDRS", "IS LEARNER"],
      [
        MEMBER,
        "started",
        "control-1",
        `https://${address}:2380`,
        `https://${address}:2379`,
        "false",
      ],
    );
  else if (command === "snapshot save" && file) {
    if (!context.files.isDir(context.path(`${file}/..`))) {
      context.write(2, `Error: could not open ${file}.part: no such file or directory\n`);
      return 1;
    }
    context.writeFile(file, `etcd snapshot of revision ${context.cluster.revision}\n`);
    context.write(1, `Snapshot saved at ${file}\n`);
  } else if (command === "snapshot save") {
    context.write(2, "Error: snapshot save expects one argument\n");
    return 1;
  } else {
    context.write(2, `Error: unknown command "${words.join(" ")}" for "etcdctl"\n`);
    return 1;
  }
  return 0;
};

export const ssh: Builtin = async (args, context) => {
  const [target, ...command] = args;
  if (!target || target.startsWith("-")) {
    context.write(2, "usage: ssh destination [command]\n");
    return 255;
  }
  const node = target.slice(target.indexOf("@") + 1);
  if (!context.cluster.get(`node/${node}`)) {
    context.write(2, `ssh: Could not resolve hostname ${node}: Name or service not known\n`);
    return 255;
  }
  const { shell } = context;
  if (command.length)
    return shell.invoke(
      command,
      {
        out: (t) => context.write(1, t),
        err: (t) => context.write(2, t),
        stdin: context.piped ? context.stdin : null,
        signal: context.signal,
      },
      { ...context.env, NODE: node },
    );
  shell.vars.set("NODE", node);
  shell.exported.add("NODE");
  context.write(
    1,
    `Welcome to ${node}.${node === "node-5" ? " Yes, the one next to the coffee machine." : ""}\ncrictl, systemctl and journalctl now mean this node.\n`,
  );
  return 0;
};
