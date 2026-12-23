import type { Builtin } from "../types";
import { inputs, options } from "./args";

export const base64: Builtin = (args, context) => {
  const { flags, rest } = options(args, "w");
  const { found, code } = inputs("base64", rest, context);
  const text = found.map((f) => f.text).join("");
  if (flags.has("d") || flags.has("--decode")) {
    try {
      const bytes = Uint8Array.from(atob(text.replace(/\s/g, "")), (c) => c.charCodeAt(0));
      context.write(1, new TextDecoder().decode(bytes));
    } catch {
      context.write(2, "base64: invalid input\n");
      return 1;
    }
    return code;
  }
  const bytes = new TextEncoder().encode(text);
  const packed = btoa(String.fromCharCode(...bytes));
  const wrapped = args.includes("-w0") ? packed : packed.replace(/.{76}(?=.)/g, "$&\n");
  context.write(1, args.includes("-w0") || !wrapped ? wrapped : `${wrapped}\n`);
  return code;
};
