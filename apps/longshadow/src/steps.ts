/** Long work as a generator that yields where the page may breathe. */
export type Steps<T = void> = Generator<void, T>;

export function runNow<T>(steps: Steps<T>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/** `pause` gets the number of steps done. */
export async function runInSteps<T>(
  steps: Steps<T>,
  pause: (done: number) => Promise<void>,
): Promise<T> {
  for (let done = 1; ; done++) {
    const next = steps.next();
    if (next.done) return next.value;
    await pause(done);
  }
}

/** A new task: events are handled and the page is painted before it. */
export function macrotask(): Promise<void> {
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.addEventListener("message", () => {
      port1.close();
      done();
    });
    port1.start();
    port2.postMessage(null);
  });
}
