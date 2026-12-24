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
  const recursive = flags.has("r") || flags.has("R");
  let code = 0;
  let warned = false;
  for (const file of rest) {
    const path = context.path(file);
    const dir = context.files.isDir(path);
    const fail = (why: string) => {
      context.write(2, `rm: cannot remove '${file}': ${why}\n`);
      code = 1;
    };
    // "/" and what `/*` expands to.
    if (recursive && path.lastIndexOf("/") === 0) {
      code = 1;
      if (warned) continue;
      warned = true;
      const wink = flags.has("--no-preserve-root")
        ? "rm: --no-preserve-root noted. The disk preserves itself. It has seen your shell history."
        : "rm: use --no-preserve-root to override this failsafe (it will not help, we checked)";
      context.write(2, `rm: it is dangerous to operate recursively on '${file}'\n${wink}\n`);
    } else if (path === "/") fail("Is a directory");
    else if (dir && !recursive) fail("Is a directory");
    else if (dir || context.files.bytes(path)) remove(context, path);
    else if (!force) fail("No such file or directory");
  }
  return code;
};
