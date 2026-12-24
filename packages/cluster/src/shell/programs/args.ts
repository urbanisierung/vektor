import type { Context } from "../types";

/** `-rn`, `-k2`, `-k 2`; `withValue` are the letters that take one. Long flags stay as they are. */
export function options(args: readonly string[], withValue = "") {
  const flags = new Set<string>();
  const values = new Map<string, string>();
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--") {
      rest.push(...args.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) flags.add(arg);
    else if (arg.length > 1 && arg.startsWith("-")) {
      for (let j = 1; j < arg.length; j++) {
        const letter = arg[j]!;
        flags.add(letter);
        if (!withValue.includes(letter)) continue;
        values.set(letter, arg.slice(j + 1) || args[++i] || "");
        break;
      }
    } else rest.push(arg);
  }
  return { flags, values, rest };
}

/** The content of each file, or stdin without files (and for "-"). */
export function inputs(name: string, files: readonly string[], context: Context) {
  let code = 0;
  const found: { file: string; text: string }[] = [];
  for (const file of files.length > 0 ? files : ["-"]) {
    const text = file === "-" ? context.stdin : file === "/dev/null" ? "" : context.file(file);
    if (text !== null) found.push({ file, text });
    else {
      const why = context.files.isDir(context.path(file))
        ? "Is a directory"
        : "No such file or directory";
      context.write(2, `${name}: ${file}: ${why}\n`);
      code = 1;
    }
  }
  return { found, code };
}

export function lines(text: string): string[] {
  const all = text.split("\n");
  if (all.at(-1) === "") all.pop();
  return all;
}

export const unlines = (all: readonly string[]): string =>
  all.length > 0 ? `${all.join("\n")}\n` : "";

/** A basic regular expression of grep and sed as one of JavaScript. */
export const basic = (pattern: string): string =>
  pattern.replace(/\\([|(){}+?])|([|(){}+?])|(\\.)/g, (_, special, plain, other) =>
    special ? special : plain ? `\\${plain}` : other,
  );
