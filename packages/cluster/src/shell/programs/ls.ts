import type { Builtin } from "../types";
import { options } from "./args";

export const ls: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const targets = rest.length > 0 ? rest : ["."];
  let code = 0;
  for (const target of targets) {
    const path = context.path(target);
    const dir = context.files.isDir(path);
    if (!dir && !context.files.bytes(path)) {
      context.write(2, `ls: cannot access '${target}': No such file or directory\n`);
      code = 2;
      continue;
    }
    const names = dir
      ? context.files.list(path).filter((n) => flags.has("a") || !n.startsWith("."))
      : [target];
    if (dir && targets.length > 1) context.write(1, `${target}:\n`);
    for (const name of names) {
      if (!flags.has("l")) {
        context.write(1, `${name}\n`);
        continue;
      }
      const full = dir ? `${path}/${name}` : path;
      const bytes = context.files.bytes(full);
      const mode = bytes ? "-rw-r--r--" : "drwxr-xr-x";
      const size = String(bytes?.length ?? 4096).padStart(6);
      context.write(1, `${mode} 1 ${context.user} ${context.user} ${size} ${name}\n`);
    }
  }
  return code;
};
