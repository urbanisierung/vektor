/** What runs on a node, seen from the node itself: the one in $NODE. */
import { iso } from "../../util/time";
import type { Builtin, Context } from "../types";

export const nodeOf = (context: Context): string => context.env["NODE"] ?? "control-1";

export const stopped = (context: Context, unit: string): boolean =>
  context.cluster.host(nodeOf(context))?.running(unit) === false;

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
    } else if (command !== "start" || stopped(context, unit))
      context.cluster.host(nodeOf(context))?.setRunning(unit, command !== "stop");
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
  if (!UNITS[unit]) {
    context.write(
      unit ? 1 : 2,
      unit ? "-- No entries --\n" : "journalctl: say which: -u kubelet\n",
    );
    return unit ? 0 : 1;
  }
  const lines = context.cluster.host(nodeOf(context))?.journal(unit) ?? [];
  const shown = lines.length
    ? lines.slice(Math.max(0, lines.length - count))
    : ["-- No entries --"];
  context.write(1, shown.map((l) => `${l}\n`).join(""));
  return 0;
};

export const ssh: Builtin = async (args, context) => {
  const [target, ...command] = args;
  if (!target || target.startsWith("-")) {
    context.write(2, "usage: ssh destination [command]\n");
    return 255;
  }
  const node = target.slice(target.indexOf("@") + 1);
  if (!context.cluster.host(node)) {
    context.write(2, `ssh: Could not resolve hostname ${node}: Name or service not known\n`);
    return 255;
  }
  const { shell } = context;
  if (command.length) {
    // As over the wire: the words are one line for the shell on the other side.
    const before = shell.vars.get("NODE");
    shell.vars.set("NODE", node);
    shell.exported.add("NODE");
    try {
      return await shell.script(command.join(" "), {
        out: (t) => context.write(1, t),
        err: (t) => context.write(2, t),
        stdin: context.piped ? context.stdin : null,
        signal: context.signal,
        timers: context.timers,
      });
    } finally {
      if (before === undefined) shell.vars.delete("NODE");
      else shell.vars.set("NODE", before);
    }
  }
  shell.vars.set("NODE", node);
  shell.exported.add("NODE");
  context.write(
    1,
    `Welcome to ${node}.${node === "node-5" ? " Yes, the one next to the coffee machine." : ""}\ncrictl, systemctl and journalctl now mean this node.\n`,
  );
  return 0;
};
