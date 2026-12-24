import type { Builtin } from "../types";
import { inputs, lines, options, unlines } from "./args";

/** head and tail: `-n 3`, `-n3`, `-3`. */
const ends =
  (name: "head" | "tail"): Builtin =>
  (args, context) => {
    const { values, rest } = options(
      args.map((a) => a.replace(/^-(\d+)$/, "-n$1")),
      "nc",
    );
    const n = Number(values.get("n") ?? 10);
    const { found, code } = inputs(name, rest, context);
    for (const { file, text } of found) {
      if (found.length > 1) context.write(1, `==> ${file} <==\n`);
      const all = lines(text);
      context.write(
        1,
        unlines(name === "head" ? all.slice(0, n) : all.slice(Math.max(0, all.length - n))),
      );
    }
    return code;
  };

export const head = ends("head");
export const tail = ends("tail");
