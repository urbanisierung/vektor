import type { Builtin } from "../types";
import { count, dump } from "../../util/text";
import { inputs, options } from "./args";

export const wc: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const { found, code } = inputs("wc", rest, context);
  for (const { file, text } of found)
    context.write(1, `${count(text, flags, file === "-" ? undefined : file)}\n`);
  return code;
};

/** Only `od -c`, with or without `-An`. */
export const od: Builtin = (args, context) => {
  const offsets = !args.some((a) => /^-\w*An/.test(a));
  const rest = args.filter((a) => !a.startsWith("-") && a !== "n");
  if (!args.some((a) => /^-\w*c/.test(a))) {
    context.write(2, "od: this od only speaks characters: od -c\n");
    return 1;
  }
  const { found, code } = inputs("od", rest, context);
  context.write(1, dump(found.map((f) => f.text).join(""), offsets));
  return code;
};
