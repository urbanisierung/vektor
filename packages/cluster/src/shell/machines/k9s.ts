/** One screen of k9s: what is broken comes first. */
import type { Manifest } from "../../api";
import { podStatus } from "../../tables/workloads";
import { age } from "../../util/time";
import { pause } from "../programs/sleep";
import type { Builtin, Context } from "../types";

const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const CYAN = "\x1b[36m";
const RESET = "\x1b[0m";
const ROWS = { deployments: 8, pods: 22 };

interface Row {
  cells: string[];
  sick: boolean;
}

function section(title: string, head: string[], rows: Row[], limit: number): string {
  const sorted = rows.toSorted((a, b) => Number(b.sick) - Number(a.sick));
  // Never hide a sick one.
  const shown = sorted.slice(0, Math.max(limit, rows.filter((r) => r.sick).length));
  const widths = head.map((h, i) => Math.max(h.length, ...shown.map((r) => r.cells[i]!.length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i]!))
      .join("  ")
      .trimEnd();
  const more = rows.length - shown.length;
  return [
    `${CYAN}${title}[${rows.length}]${RESET}`,
    line(head),
    ...shown.map((r) => `${r.sick ? RED : GREEN}${line(r.cells)}${RESET}`),
    ...(more ? [`… ${more} more, all healthy`] : []),
    "",
  ].join("\n");
}

const name = (o: Manifest) => [o.metadata.namespace!, o.metadata.name];

function screen({ cluster }: Context, namespace: string | undefined): string {
  const since = (o: Manifest) => age(o.metadata["creationTimestamp"] as string, cluster.now);
  const deployments = cluster.list("deployment", namespace).map((d) => {
    const ready = d["status"]?.readyReplicas ?? 0;
    const wanted: number = d["spec"].replicas;
    const updated: number = d["status"]?.updatedReplicas ?? 0;
    return {
      cells: [...name(d), `${ready}/${wanted}`, String(updated), since(d)],
      sick: ready < wanted || updated < wanted,
    };
  });
  const pods = cluster.list("pod", namespace).map((p) => {
    const containers: { ready: boolean; restartCount: number }[] =
      p["status"]?.containerStatuses ?? [];
    const ready = containers.filter((c) => c.ready).length;
    const total: number = p["spec"].containers.length;
    const status = podStatus(p);
    const restarts = containers.reduce((n, c) => n + c.restartCount, 0);
    return {
      cells: [
        ...name(p),
        `${ready}/${total}`,
        status,
        String(restarts),
        p["spec"].nodeName ?? "<none>",
        since(p),
      ],
      sick: status !== "Completed" && (status !== "Running" || ready < total),
    };
  });
  return [
    `${CYAN}K9s${RESET}  Context: prod  Namespace: ${namespace ?? "all"}`,
    "",
    section(
      "Deployments",
      ["NAMESPACE", "NAME", "READY", "UP-TO-DATE", "AGE"],
      deployments,
      ROWS.deployments,
    ),
    section(
      "Pods",
      ["NAMESPACE", "NAME", "READY", "STATUS", "RESTARTS", "NODE", "AGE"],
      pods,
      ROWS.pods,
    ),
  ].join("\n");
}

export const k9s: Builtin = async (args, context) => {
  let namespace: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const found = /^(?:-n|--namespace(?:=|$))(.*)$/.exec(arg);
    if (found) {
      namespace = found[1] || args[++i];
      if (!namespace) {
        context.write(2, `Error: flag needs an argument: ${arg}\n`);
        return 1;
      }
    } else if (arg === "-A" || arg === "--all-namespaces") namespace = undefined;
    else {
      const what = arg.startsWith("--")
        ? `unknown flag: ${arg}`
        : arg.startsWith("-")
          ? `unknown shorthand flag: '${arg[1]}' in ${arg}`
          : `unknown command "${arg}" for "k9s"`;
      context.write(2, `Error: ${what}\n`);
      return 1;
    }
  }
  const { signal } = context;
  for (;;) {
    context.write(1, `${signal ? "\x1b[2J\x1b[H" : ""}${screen(context, namespace)}`);
    if (!signal) return 0;
    if (!(await pause(2, signal))) return 130;
  }
};
