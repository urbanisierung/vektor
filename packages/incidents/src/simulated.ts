/** Time for the programs of a terminal that passes only when all of them wait. */
import type { Timers } from "@vektor/kubectl";
import type { Cluster } from "@vektor/cluster";

interface Timer {
  at: number;
  done(): void;
}

const SECOND = 1000;

/** Lets everything run that does not wait: promises come before this. */
const turn = (): Promise<void> => new Promise((done) => setTimeout(done));

/**
 * However slow the computer is, a program sees the same: a command that only computes takes no time at
 * all, and while one waits the cluster goes on, second by second.
 */
class Simulated implements Timers {
  private readonly cluster: Cluster;
  /** In milliseconds. The cluster knows only whole seconds, and the game may hold it still. */
  private time = 0;
  private seen: number;
  private busy = 0;
  private readonly timers = new Set<Timer>();

  constructor(cluster: Cluster) {
    this.cluster = cluster;
    this.seen = cluster.now;
  }

  now(): number {
    // Somebody else has let the cluster go on.
    this.time += Math.max(0, this.cluster.now - this.seen) * SECOND;
    this.seen = this.cluster.now;
    return this.time;
  }

  set(done: () => void, ms: number): Timer {
    const timer = { at: this.now() + ms, done };
    this.timers.add(timer);
    return timer;
  }

  clear(timer: unknown): void {
    this.timers.delete(timer as Timer);
  }

  async during<T>(work: Promise<T>): Promise<T> {
    this.busy++;
    try {
      return await work;
    } finally {
      this.busy--;
    }
  }

  /** To what somebody waits for next, at most to the end of this second. True at that end. */
  private pass(): boolean {
    let next: Timer | undefined;
    // The first of those that are due together, as it is with real timers.
    for (const timer of this.timers) if (!next || timer.at < next.at) next = timer;
    const end = (Math.floor(this.now() / SECOND) + 1) * SECOND;
    if (next && next.at < end) {
      this.time = Math.max(this.time, next.at);
      this.timers.delete(next);
      next.done();
      return false;
    }
    this.cluster.advance(1);
    this.time = end;
    this.seen = this.cluster.now;
    return true;
  }

  /** Until `program` ends. After `patience` seconds comes Ctrl-C. */
  async run<T>(program: Promise<T>, patience: number, stop: () => void): Promise<T> {
    let over = false;
    const ended = program.finally(() => (over = true));
    // Whoever called hears of it below.
    ended.catch(() => {});
    let seconds = 0;
    for (;;) {
      // One after the other is the point.
      // oxlint-disable-next-line no-await-in-loop
      await turn();
      if (over) return ended;
      if (this.busy === 0 && this.pass() && ++seconds === patience) stop();
    }
  }
}

const all = new WeakMap<Cluster, Simulated>();

/** One for each cluster: a program in the background lives longer than a line. */
export function simulated(cluster: Cluster): Simulated {
  const found = all.get(cluster) ?? new Simulated(cluster);
  all.set(cluster, found);
  return found;
}
