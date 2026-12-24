import type { Builtin } from "../types";
import { options } from "./args";

export const tee: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  for (const file of rest)
    context.writeFile(file, (flags.has("a") ? (context.file(file) ?? "") : "") + context.stdin);
  context.write(1, context.stdin);
  return 0;
};
