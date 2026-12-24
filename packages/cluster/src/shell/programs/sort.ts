import type { Builtin } from "../types";
import { inputs, lines, options, unlines } from "./args";

export const sort: Builtin = (args, context) => {
  const { flags, values, rest } = options(args, "kt");
  const { found, code } = inputs("sort", rest, context);
  const column = Number.parseInt(values.get("k") ?? "0", 10);
  const numeric = flags.has("n") || /n/.test(values.get("k") ?? "");
  const key = (line: string) =>
    column
      ? line
          .trim()
          .split(values.get("t") ?? /\s+/)
          .slice(column - 1)
          .join(" ")
      : line;
  const order = (a: string, b: string): number => {
    const x = key(a);
    const y = key(b);
    const by = numeric ? (Number.parseFloat(x) || 0) - (Number.parseFloat(y) || 0) : 0;
    return by || (x < y ? -1 : x > y ? 1 : 0);
  };
  let all = found.flatMap((f) => lines(f.text)).toSorted(order);
  if (flags.has("u")) all = [...new Set(all)];
  if (flags.has("r")) all.reverse();
  context.write(1, unlines(all));
  return code;
};
