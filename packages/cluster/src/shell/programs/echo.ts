import type { Builtin } from "../types";

export const echo: Builtin = (args, context) => {
  let rest = args;
  let newline = true;
  let escapes = false;
  while (/^-[ne]+$/.test(rest[0] ?? "")) {
    newline &&= !rest[0]!.includes("n");
    escapes ||= rest[0]!.includes("e");
    rest = rest.slice(1);
  }
  let text = rest.join(" ");
  if (escapes)
    text = text.replace(/\\([nt\\])/g, (_, c: string) =>
      c === "n" ? "\n" : c === "t" ? "\t" : "\\",
    );
  context.write(1, newline ? `${text}\n` : text);
  return 0;
};
