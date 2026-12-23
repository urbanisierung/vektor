import type { Builtin } from "../types";
import { basic, inputs, lines, options, unlines } from "./args";

export const sed: Builtin = (args, context) => {
  const inPlace = args.includes("-i");
  const { flags, rest } = options(args.filter((a) => a !== "-i"));
  const script = rest.shift() ?? "";
  const drop = /^\/((?:\\.|[^/])*)\/d$/.exec(script)?.[1];
  const found = /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gi]*)$/.exec(script);
  /** Writes what came of each file back into it, or prints it. */
  const run = (edit: (line: string) => string | null) => {
    const read = inputs("sed", rest, context);
    for (const { file, text } of read.found) {
      const out = lines(text).flatMap((l) => edit(l) ?? []);
      if (inPlace && file !== "-") context.writeFile(file, unlines(out));
      else context.write(1, unlines(out));
    }
    return read.code;
  };
  if (drop !== undefined) {
    const matches = new RegExp(flags.has("E") ? drop : basic(drop));
    return run((l) => (matches.test(l) ? null : l));
  }
  if (!found) {
    context.write(
      2,
      `sed: -e expression #1, char 1: unknown command (only s///g and /x/d work here)\n`,
    );
    return 1;
  }
  const [, delimiter, pattern, replacement, modes] = found as unknown as string[];
  const unescape = (s: string) => s.replaceAll(`\\${delimiter}`, delimiter!);
  const source = unescape(pattern!);
  const expression = new RegExp(flags.has("E") ? source : basic(source), modes);
  const to = unescape(replacement!)
    .replace(/\$/g, "$$$$")
    .replace(/\\(\d)|\\&|(&)|\\n/g, (m, group, all) =>
      group ? `$${group}` : all ? "$$&" : m === "\\n" ? "\n" : "&",
    );
  return run((l) => l.replace(expression, to));
};
