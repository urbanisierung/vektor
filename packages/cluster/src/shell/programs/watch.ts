import type { Builtin } from "../types";
import { date } from "./date";
import { pause } from "../pause";

export const watch: Builtin = async (args, context) => {
  let interval = 2;
  let rest = args;
  if (rest[0]?.startsWith("-n")) {
    const value = rest[0].slice(2);
    interval = Number(value || rest[1]);
    rest = rest.slice(value ? 1 : 2);
  }
  const line = rest.join(" ");
  if (!line || !(interval > 0)) {
    context.write(2, "Usage: watch [-n seconds] command\n");
    return 1;
  }
  const { shell, signal, timers } = context;
  for (;;) {
    let shown = "";
    const add = (t: string) => (shown += t);
    await shell.script(line, { out: add, err: add, stdin: null, signal, timers });
    const head = `Every ${interval.toFixed(1)}s: ${line}    ${shell.host}: ${date(context.cluster.now)}`;
    context.write(1, `\x1b[2J\x1b[H${head}\n\n${shown}`);
    // Without a way to press Ctrl-C, once is enough.
    if (!signal) return 0;
    if (!(await pause(interval, context))) return 130;
  }
};
