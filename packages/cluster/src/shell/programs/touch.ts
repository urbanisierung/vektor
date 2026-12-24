import type { Builtin } from "../types";

export const touch: Builtin = (args, context) => {
  for (const file of args.filter((a) => !a.startsWith("-")))
    if (context.file(file) === null && !context.files.isDir(context.path(file)))
      context.writeFile(file, "");
  return 0;
};
