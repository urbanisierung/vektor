import type { Builtin } from "../types";
import { inputs, lines, options, unlines } from "./args";

export const uniq: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const { found, code } = inputs("uniq", rest, context);
  const runs: { line: string; count: number }[] = [];
  for (const line of found.flatMap((f) => lines(f.text))) {
    const last = runs.at(-1);
    if (last?.line === line) last.count++;
    else runs.push({ line, count: 1 });
  }
  const show = runs.map((r) =>
    flags.has("c") ? `${String(r.count).padStart(7)} ${r.line}` : r.line,
  );
  context.write(1, unlines(show));
  return code;
};
