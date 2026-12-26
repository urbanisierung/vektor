import { pause } from "../pause";
import type { Builtin } from "../types";

export const sleep: Builtin = async (args, context) => {
  const found = /^(\d*\.?\d+)([smh]?)$/.exec(args[0] ?? "");
  if (!found) {
    context.write(2, `sleep: invalid time interval '${args[0] ?? ""}'\n`);
    return 1;
  }
  const seconds = Number(found[1]) * (found[2] === "h" ? 3600 : found[2] === "m" ? 60 : 1);
  return (await pause(seconds, context)) ? 0 : 130;
};
