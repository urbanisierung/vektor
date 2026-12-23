import type { Builtin, Context } from "../types";
import { basic, inputs, lines, options } from "./args";

/** All files below a directory, as grep -r names them. */
function walk(context: Context, name: string): string[] {
  if (!context.files.isDir(context.path(name))) return [name];
  return context.files
    .list(context.path(name))
    .flatMap((entry) => walk(context, `${name.replace(/\/$/, "")}/${entry}`));
}

export const grep: Builtin = (args, context) => {
  const { flags, values, rest } = options(args, "eAB");
  const pattern = values.get("e") ?? rest.shift();
  if (pattern === undefined) {
    context.write(2, "Usage: grep [OPTION]... PATTERNS [FILE]...\n");
    return 2;
  }
  let expression: RegExp;
  try {
    expression = new RegExp(flags.has("E") ? pattern : basic(pattern), flags.has("i") ? "i" : "");
  } catch {
    context.write(2, "grep: Unmatched ( or [ or \\{\n");
    return 2;
  }
  const recursive = flags.has("r") || flags.has("R");
  const files = recursive
    ? (rest.length > 0 ? rest : ["."]).flatMap((f) => walk(context, f))
    : rest;
  const { found, code } = inputs("grep", files, context);
  const after = Number(values.get("A") ?? 0);
  const before = Number(values.get("B") ?? 0);
  let any = false;
  for (const { file, text } of found) {
    const all = lines(text);
    const hits = all.map((line) => expression.test(line) !== flags.has("v"));
    const count = hits.filter(Boolean).length;
    any ||= count > 0;
    if (flags.has("q")) continue;
    const name = recursive || files.length > 1 ? file : "";
    if (flags.has("c")) {
      context.write(1, `${name && `${name}:`}${count}\n`);
      continue;
    }
    let printed = -1;
    for (let i = 0; i < all.length; i++) {
      const near = hits.slice(Math.max(0, i - after), i + before + 1).includes(true);
      if (!near) continue;
      if ((after || before) && printed >= 0 && i > printed + 1) context.write(1, "--\n");
      const mark = hits[i] ? ":" : "-";
      const number = flags.has("n") ? `${i + 1}${mark}` : "";
      context.write(1, `${name && name + mark}${number}${all[i]}\n`);
      printed = i;
    }
  }
  return code ? 2 : any ? 0 : 1;
};
