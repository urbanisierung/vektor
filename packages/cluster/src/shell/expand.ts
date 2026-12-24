/** Variables, `$(…)`, `~`, word splitting and globs. */
import { type Files, resolvePath } from "@vektor/kubectl";
import type { Word } from "./parse";

export interface Scope {
  variable(name: string): string;
  /** What `$(script)` prints. */
  substitute(script: string): Promise<string>;
  files: Files;
  cwd: string;
  home: string;
}

interface Field {
  value: string;
  /** The same as a regular expression, when it has unquoted `*`, `?` or `[`. */
  pattern: string;
  glob: boolean;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toPattern = (s: string): string =>
  s
    .split(/(\*|\?|\[[^\]]*\])/)
    .map((p, i) =>
      i % 2 === 0 ? escape(p) : p === "*" ? "[^/]*" : p === "?" ? "[^/]" : p.replace("[!", "[^"),
    )
    .join("");

function matches(field: Field, { files, cwd }: Scope): string[] {
  const cut = field.value.lastIndexOf("/") + 1;
  const dir = field.value.slice(0, cut);
  const name = field.value.slice(cut);
  if (!/[*?[]/.test(name)) return [field.value];
  const pattern = new RegExp(`^${toPattern(name)}$`);
  const found = files
    .list(resolvePath(cwd, dir || "."))
    .filter((f) => pattern.test(f) && (name.startsWith(".") || !f.startsWith(".")));
  return found.length > 0 ? found.map((f) => dir + f) : [field.value];
}

/** One word into its fields. Without `split`, as on the right of an assignment, into one. */
export async function expand(word: Word, scope: Scope, split = true): Promise<string[]> {
  const fields: Field[] = [];
  let field: Field | null = null;
  const add = (value: string, quoted: boolean) => {
    field ??= { value: "", pattern: "", glob: false };
    field.value += value;
    field.pattern += quoted ? escape(value) : value;
    field.glob ||= !quoted && /[*?[]/.test(value);
  };
  const end = () => {
    if (field) fields.push(field);
    field = null;
  };
  for (const [i, part] of word.entries()) {
    if (part.type === "text") {
      let value = part.value;
      if (i === 0 && !part.quoted && /^~(\/|$)/.test(value)) value = scope.home + value.slice(1);
      add(value, part.quoted);
      continue;
    }
    const value =
      part.type === "var"
        ? scope.variable(part.value)
        : (await scope.substitute(part.value)).replace(/\n+$/, "");
    if (part.quoted || !split) add(value, true);
    else
      for (const [j, piece] of value.split(/[ \t\n]+/).entries()) {
        if (j > 0) end();
        if (piece) add(piece, false);
      }
  }
  end();
  if (!split) return [fields[0]?.value ?? ""];
  return fields.flatMap((f) => (f.glob ? matches(f, scope) : [f.value]));
}
