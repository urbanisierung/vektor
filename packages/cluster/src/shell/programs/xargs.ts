import type { Builtin } from "../types";

export const xargs: Builtin = async (args, context) => {
  let size = Number.POSITIVE_INFINITY;
  let command = args;
  if (command[0]?.startsWith("-n")) {
    const value = command[0].slice(2);
    size = Number(value || command[1]) || 1;
    command = command.slice(value ? 1 : 2);
  }
  if (command.length === 0) command = ["echo"];
  const items = context.stdin.split(/\s+/).filter(Boolean);
  let code = 0;
  for (let at = 0; at < items.length && !context.signal?.aborted; at += size) {
    const status = await context.shell.invoke([...command, ...items.slice(at, at + size)], {
      out: (t) => context.write(1, t),
      err: (t) => context.write(2, t),
      stdin: null,
      signal: context.signal,
      timers: context.timers,
      edit: context.edit,
    });
    if (status !== 0) code = 123;
  }
  return code;
};
