import type { Builtin } from "../types";

export const vi: Builtin = async (args, context) => {
  const file = args.find((a) => !a.startsWith("-"));
  if (!context.edit || !file) {
    context.write(2, file ? "vi: no editor on this terminal\n" : "vi: which file?\n");
    return 1;
  }
  if (context.files.isDir(context.path(file))) {
    context.write(2, `vi: ${file}: Is a directory\n`);
    return 1;
  }
  const text = await context.edit(file, context.file(file) ?? "");
  if (text !== null) context.writeFile(file, text);
  return 0;
};
