import type { Builtin } from "../types";
import { inputs, options } from "./args";

export const wc: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const { found, code } = inputs("wc", rest, context);
  const wanted = ["l", "w", "c"].filter((f) => flags.size === 0 || flags.has(f));
  for (const { file, text } of found) {
    const count: Record<string, number> = {
      l: text.split("\n").length - 1,
      w: text.split(/\s+/).filter(Boolean).length,
      c: new TextEncoder().encode(text).length,
    };
    const numbers = wanted.map((f) => String(count[f]).padStart(wanted.length > 1 ? 7 : 1));
    context.write(1, `${numbers.join(" ")}${file === "-" ? "" : ` ${file}`}\n`);
  }
  return code;
};
