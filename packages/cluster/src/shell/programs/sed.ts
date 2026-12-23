import type { Builtin } from "../types";
import { basic, inputs, lines, options, unlines } from "./args";

export const sed: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const script = rest.shift() ?? "";
  const found = /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gi]*)$/.exec(script);
  if (!found) {
    context.write(2, `sed: -e expression #1, char 1: unknown command (only s///g works here)\n`);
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
  const read = inputs("sed", rest, context);
  const out = read.found.flatMap((f) => lines(f.text)).map((l) => l.replace(expression, to));
  context.write(1, unlines(out));
  return read.code;
};
