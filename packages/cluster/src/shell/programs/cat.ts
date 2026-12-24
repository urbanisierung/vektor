import type { Builtin } from "../types";
import { inputs, options } from "./args";

export const cat: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const { found, code } = inputs("cat", rest, context);
  let number = 0;
  for (const { text } of found)
    context.write(
      1,
      flags.has("n")
        ? text.replace(/^(?=[\s\S])/gm, () => `${String(++number).padStart(6)}\t`)
        : text,
    );
  return code;
};
