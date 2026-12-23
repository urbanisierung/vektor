import type { Builtin } from "../types";
import { options } from "./args";

/** "a-z\n" as its characters. */
function set(text: string): string[] {
  const plain = text
    .replace("[:lower:]", "a-z")
    .replace("[:upper:]", "A-Z")
    .replace("[:digit:]", "0-9")
    .replace("[:space:]", " \t\n")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t");
  return [...plain.matchAll(/(.)-(.)|([\s\S])/g)].flatMap(([, from, to, one]) => {
    if (one !== undefined) return [one];
    const first = from!.charCodeAt(0);
    return Array.from({ length: to!.charCodeAt(0) - first + 1 }, (_, i) =>
      String.fromCharCode(first + i),
    );
  });
}

export const tr: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const from = set(rest[0] ?? "");
  const to = set(rest[1] ?? "");
  if (from.length === 0 || (!flags.has("d") && to.length === 0)) {
    context.write(2, "tr: missing operand\n");
    return 1;
  }
  const out = [...context.stdin].map((c) => {
    const at = from.indexOf(c);
    if (at < 0) return c;
    return flags.has("d") ? "" : (to[at] ?? to.at(-1)!);
  });
  context.write(1, out.join(""));
  return 0;
};
