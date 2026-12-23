import type { Builtin } from "../types";

/** False when Ctrl-C came first. */
export const pause = (seconds: number, signal?: AbortSignal): Promise<boolean> =>
  new Promise((done) => {
    if (signal?.aborted) return done(false);
    const stop = () => {
      clearTimeout(timer);
      done(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      done(true);
    }, seconds * 1000);
    signal?.addEventListener("abort", stop, { once: true });
  });

export const sleep: Builtin = async (args, context) => {
  const found = /^(\d*\.?\d+)([smh]?)$/.exec(args[0] ?? "");
  if (!found) {
    context.write(2, `sleep: invalid time interval '${args[0] ?? ""}'\n`);
    return 1;
  }
  const seconds = Number(found[1]) * (found[2] === "h" ? 3600 : found[2] === "m" ? 60 : 1);
  return (await pause(seconds, context.signal)) ? 0 : 130;
};
