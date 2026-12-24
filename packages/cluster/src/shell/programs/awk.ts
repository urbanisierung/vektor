import type { Builtin } from "../types";
import { inputs, lines, options, unlines } from "./args";

export const awk: Builtin = (args, context) => {
  const { values, rest } = options(args, "F");
  const program = rest.shift() ?? "";
  const list = /^\s*\{\s*print\b([^}]*)\}\s*$/.exec(program)?.[1]?.trim();
  const fields = list ? list.split(",").map((f) => /^\s*\$(\d+|NF)\s*$/.exec(f)?.[1]) : ["0"];
  if (list === undefined || fields.includes(undefined)) {
    context.write(2, "awk: this one only knows '{print $N}'. The rest of awk is on vacation.\n");
    return 2;
  }
  const { found, code } = inputs("awk", rest, context);
  const separator = values.get("F") ?? /\s+/;
  const out = found
    .flatMap((f) => lines(f.text))
    .map((line) => {
      const parts = (values.has("F") ? line : line.trim()).split(separator);
      return fields
        .map((f) => (f === "0" ? line : (parts[(f === "NF" ? parts.length : Number(f)) - 1] ?? "")))
        .join(" ");
    });
  context.write(1, unlines(out));
  return code;
};
