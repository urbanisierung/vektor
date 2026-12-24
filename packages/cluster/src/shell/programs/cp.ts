import type { Builtin } from "../types";

export const cp: Builtin = (args, context) => {
  const [from, to] = args.filter((a) => !a.startsWith("-"));
  if (from === undefined || to === undefined) {
    context.write(2, "cp: missing file operand\n");
    return 1;
  }
  const text = context.file(from);
  if (text === null) {
    context.write(2, `cp: cannot stat '${from}': No such file or directory\n`);
    return 1;
  }
  const name = from.slice(from.lastIndexOf("/") + 1);
  context.writeFile(context.files.isDir(context.path(to)) ? `${to}/${name}` : to, text);
  return 0;
};
