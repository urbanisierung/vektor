import type { Builtin } from "../types";

/** The night the pager went off. */
const START = Date.UTC(2026, 11, 23, 3, 0, 0);

export const date = (now: number): string =>
  new Date(START + now * 1000).toUTCString().replace("GMT", "UTC");

export const dateProgram: Builtin = (args, context) => {
  const at = new Date(START + context.cluster.now * 1000);
  const iso = at.toISOString();
  const format = args.find((a) => a.startsWith("+"));
  const fields: Record<string, string> = {
    s: String(Math.floor(at.getTime() / 1000)),
    F: iso.slice(0, 10),
    T: iso.slice(11, 19),
    Y: iso.slice(0, 4),
    m: iso.slice(5, 7),
    d: iso.slice(8, 10),
    H: iso.slice(11, 13),
    M: iso.slice(14, 16),
    S: iso.slice(17, 19),
  };
  const text = format
    ? format.slice(1).replace(/%(\w)/g, (m, f: string) => fields[f] ?? m)
    : date(context.cluster.now);
  context.write(1, `${text}\n`);
  return 0;
};
