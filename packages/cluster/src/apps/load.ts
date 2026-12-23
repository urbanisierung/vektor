/** Processor use that follows the work of the last seconds: what `kubectl top` and an autoscaler see. */
import type { Container } from "../api";
import type { Process } from "../kubelet/process";

const WINDOW = 15;

/** Counts requests or messages that this container has handled. */
export function handled(c: Container, count = 1): void {
  const seen = (c.memory["load"] ??= new Map<number, number>()) as Map<number, number>;
  seen.set(c.now, (seen.get(c.now) ?? 0) + count);
}

/** Sets the usage: `idle` millicores, and `each` for every request or message a second. */
export function busy(c: Container, idle: number, each: number): void {
  const seen = c.memory["load"] as Map<number, number> | undefined;
  let sum = 0;
  for (const [at, count] of seen ?? [])
    if (at <= c.now - WINDOW) seen!.delete(at);
    else sum += count;
  c.use(idle + (sum / WINDOW) * each, (c as Process).usage.memory);
}
