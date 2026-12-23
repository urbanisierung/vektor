import type { Builtin } from "../types";
import { basic, inputs, lines, options, unlines } from "./args";

export const sed: Builtin = (args, context) => {
  const inPlace = args.includes("-i");
  const { flags, rest } = options(args.filter((a) => a !== "-i"));
  const script = rest.shift() ?? "";
  const drop = /^\/((?:\\.|[^/])*)\/d$/.exec(script)?.[1];
  const found = /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gi]*)$/.exec(script);
  /** Writes what came of each file back into it, or prints it. */
  const run = (edit: (line: string, n: number, last: boolean) => string | string[] | null) => {
    const read = inputs("sed", rest, context);
    for (const { file, text } of read.found) {
      const out = lines(text).flatMap((l, i, all) => edit(l, i + 1, i === all.length - 1) ?? []);
      if (inPlace && file !== "-") context.writeFile(file, unlines(out));
      else context.write(1, unlines(out));
    }
    return read.code;
  };
  if (drop !== undefined) {
    const matches = new RegExp(flags.has("E") ? drop : basic(drop));
    return run((l) => (matches.test(l) ? null : l));
  }
  const print = /^(?:(\d+|\$|\/(?:\\.|[^/])*\/)(?:,(\d+|\$|\/(?:\\.|[^/])*\/))?)?p$/.exec(script);
  if (print) {
    const [, from, to] = print;
    const is = (address: string, line: string, n: number, last: boolean): boolean => {
      if (address === "$") return last;
      if (!address.startsWith("/")) return n === Number(address);
      const source = address.slice(1, -1);
      return new RegExp(flags.has("E") ? source : basic(source)).test(line);
    };
    let within = false;
    return run((l, n, last) => {
      let selected = !from || within;
      if (within) within = !(is(to!, l, n, last) || (/^\d/.test(to!) && n >= Number(to)));
      else if (from && is(from, l, n, last)) {
        selected = true;
        // An end that is already behind: only this line.
        within = to !== undefined && !(/^\d/.test(to) && n >= Number(to)) && !(to === "$" && last);
      }
      const quiet = flags.has("n");
      if (!selected) return quiet ? null : l;
      return quiet ? l : [l, l];
    });
  }
  if (!found) {
    context.write(
      2,
      `sed: -e expression #1, char 1: unknown command (only s///g, /x/d and p with addresses work here)\n`,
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
