import type { Builtin } from "../types";
import { options } from "./args";

export const mkdir: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  let code = 0;
  for (const dir of rest) {
    const path = context.path(dir);
    const fail = (why: string) => {
      context.write(2, `mkdir: cannot create directory '${dir}': ${why}\n`);
      code = 1;
    };
    const exists = context.files.isDir(path) || context.files.bytes(path);
    if (exists && !flags.has("p")) fail("File exists");
    else if (!flags.has("p") && !context.files.isDir(context.path(`${path}/..`)))
      fail("No such file or directory");
    else context.files.mkdir(path);
  }
  return code;
};
