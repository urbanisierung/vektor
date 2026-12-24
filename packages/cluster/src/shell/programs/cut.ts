import type { Builtin } from "../types";
import { inputs, lines, options, unlines } from "./args";

/** "1,3-5,7-" as a test for a position, counted from 1. */
function chosen(list: string): (at: number) => boolean {
  const ranges = list.split(",").map((part) => {
    const [from, to] = part.split("-");
    return [Number(from || 1), to === undefined ? Number(from) : Number(to || Infinity)] as const;
  });
  return (at) => ranges.some(([from, to]) => at >= from && at <= to);
}

export const cut: Builtin = (args, context) => {
  const { values, rest } = options(args, "dfc");
  const list = values.get("f") ?? values.get("c");
  if (list === undefined) {
    context.write(2, "cut: you must specify a list of bytes, characters, or fields\n");
    return 1;
  }
  const { found, code } = inputs("cut", rest, context);
  const has = chosen(list);
  const delimiter = values.get("d") ?? "\t";
  const out = found
    .flatMap((f) => lines(f.text))
    .map((line) => {
      if (values.has("c")) return [...line].filter((_, i) => has(i + 1)).join("");
      if (!line.includes(delimiter)) return line;
      return line
        .split(delimiter)
        .filter((_, i) => has(i + 1))
        .join(delimiter);
    });
  context.write(1, unlines(out));
  return code;
};
