import type { Timers } from "@vektor/kubectl";

const REAL: Pick<Timers, "set" | "clear"> = {
  set: (done, ms) => setTimeout(done, ms),
  clear: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

/** False when Ctrl-C came first. */
export const pause = (
  seconds: number,
  {
    signal,
    timers = REAL,
  }: { signal?: AbortSignal | undefined; timers?: Timers | undefined | typeof REAL },
): Promise<boolean> =>
  new Promise((done) => {
    if (signal?.aborted) return done(false);
    const stop = () => {
      timers.clear(timer);
      done(false);
    };
    const timer = timers.set(() => {
      signal?.removeEventListener("abort", stop);
      done(true);
    }, seconds * 1000);
    signal?.addEventListener("abort", stop, { once: true });
  });

/** Around what only the computer has to wait for (loading, unpacking): no time passes for it. */
export const computing = <T>(timers: Timers | undefined, work: Promise<T>): Promise<T> =>
  timers ? timers.during(work) : work;
