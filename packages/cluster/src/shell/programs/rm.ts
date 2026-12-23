import type { Builtin, Context } from "../types";
import { options } from "./args";

function remove(context: Context, path: string): void {
  if (context.files.isDir(path))
    for (const name of context.files.list(path)) remove(context, `${path}/${name}`);
  context.files.remove(path);
}

export const rm: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const force = flags.has("f");
  let code = 0;
  for (const file of rest) {
    const path = context.path(file);
    const dir = context.files.isDir(path);
    const fail = (why: string) => {
      context.write(2, `rm: cannot remove '${file}': ${why}\n`);
      code = 1;
    };
    if (path === "/") fail("Permission denied. Nice try.");
    else if (dir && !flags.has("r") && !flags.has("R")) fail("Is a directory");
    else if (dir || context.files.bytes(path)) remove(context, path);
    else if (!force) fail("No such file or directory");
  }
  return code;
};
