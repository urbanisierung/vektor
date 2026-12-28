/**
 * How much work the GPU gets at a time. A computer draws its own windows with the same GPU, and a shader compiles on the
 * processor it runs on: a game that hands over all it has at once makes the whole system stand still, and in the end
 * the browser or the system takes the graphics away from it.
 */

/** Work of the start, for a loading bar. */
export interface Work {
  readonly asked: number;
  readonly done: number;
}

export interface Pace {
  readonly work: { asked: number; done: number };
  /** Counts `job` as work of the start. */
  count<T>(job: Promise<T>): Promise<T>;
  /** Resolves when the GPU has done all it was given. Between two pieces of work, whenever they are many. */
  turn(): Promise<void>;
  /** Work that goes on aside, piece by piece. */
  aside(job: () => Promise<void>): void;
  /** Resolves when nothing goes on aside. */
  settled(): Promise<void>;
  /** While true, no `turn` ends and no job begins. */
  hold(value: boolean): void;
  readonly held: boolean;
  /** Resolves when nothing is on hold. */
  free(): Promise<void>;
  /** Milliseconds that the GPU has worked on what the last `turn` waits for, 0 for nothing. */
  readonly late: number;
}

const paces = new WeakMap<GPUDevice, Pace>();

/** The same for all that use `device`. */
export function paceOf(device: GPUDevice): Pace {
  let pace = paces.get(device);
  if (!pace) paces.set(device, (pace = createPace(device.queue)));
  return pace;
}

export function createPace(
  queue: Pick<GPUQueue, "onSubmittedWorkDone">,
  now: () => number = () => performance.now(),
): Pace {
  const work = { asked: 0, done: 0 };
  let last: Promise<void> = Promise.resolve();
  let held: (() => void)[] | undefined; // who waits for its end
  /** When each turn began that is not over. */
  const turns = new Set<{ at: number }>();
  const pace: Pace = {
    work,
    count(job) {
      work.asked++;
      const over = (): void => void work.done++;
      job.then(over, over);
      return job;
    },
    async turn() {
      const turn = { at: now() };
      turns.add(turn);
      await queue.onSubmittedWorkDone();
      turns.delete(turn);
      await pace.free();
    },
    get held() {
      return held !== undefined;
    },
    async free() {
      while (pace.held) await new Promise<void>((go) => held!.push(go));
    },
    hold(value) {
      if (value === (held !== undefined)) return;
      const waiting = held;
      held = value ? [] : undefined;
      for (const go of waiting ?? []) go();
    },
    get late() {
      for (const { at } of turns) return now() - at; // the oldest is the first
      return 0;
    },
    aside(job) {
      // One after the other: two at once would be twice the work.
      last = last.then(job).catch((error: unknown) => console.error(error));
    },
    async settled() {
      for (let seen; seen !== last;) await (seen = last);
    },
  };
  return pace;
}

/** Pipelines that compile side by side: a compiler takes a whole core, and the system needs some, too. */
export const compilers = (cores: number): number => Math.max(2, Math.min(6, cores >> 1));

/** Runs at most `most` jobs at once, the others wait in their order. */
export function gate(most: number): <T>(job: () => Promise<T>) => Promise<T> {
  let free = most;
  const waiting: (() => void)[] = [];
  return async (job) => {
    if (free > 0) free--;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  };
}

/** Milliseconds of the GPU's time for a frame that leaves the system room. */
const LIGHT = 20;
/** From here on frames come one by one and in pieces. */
const HEAVY = 40;
/** A frame that is under way for so long keeps no other waiting: some browsers forget to answer. */
const FORGOTTEN = 5000;
const LEAST = 1 / 32;

export interface FramePace {
  /** A frame now would only wait behind others. */
  readonly busy: boolean;
  /** Milliseconds that the GPU took for the last frame that it finished; Infinity before the first. */
  readonly took: number;
  /** Milliseconds since the oldest frame that it has not finished was handed over, 0 for none. */
  readonly late: number;
  /** How much of the work that comes only once, such as shadow maps of lamps at rest, a frame may do: 0..1. */
  readonly share: number;
  /** Whether a frame goes to the GPU in pieces, between which other programs get their turn. */
  readonly pieces: boolean;
  /** After a frame's submit. */
  submitted(): void;
}

/** `whole`: no limits, for stills, which show the same whatever the computer. */
export function createFramePace(
  queue: Pick<GPUQueue, "onSubmittedWorkDone">,
  whole: boolean,
  now: () => number = () => performance.now(),
): FramePace {
  const since: number[] = [];
  let took = Infinity;
  let share = whole ? 1 : LEAST;
  let free = 0; // when the GPU became so
  const done = (): void => {
    const time = now();
    took = time - Math.max(since.shift() ?? time, free);
    free = time;
    if (whole) return;
    if (took < LIGHT) share = Math.min(1, share * 2);
    else if (took > HEAVY) share = Math.max(LEAST, share / 2);
  };
  return {
    get busy() {
      if (whole || since.length === 0 || now() - since.at(-1)! > FORGOTTEN) return false;
      return since.length >= (took > HEAVY ? 1 : 3);
    },
    get took() {
      return took;
    },
    get late() {
      return since.length > 0 ? now() - since[0]! : 0;
    },
    get share() {
      return share;
    },
    get pieces() {
      return !whole && took > HEAVY;
    },
    submitted() {
      since.push(now());
      queue.onSubmittedWorkDone().then(done, done);
    },
  };
}
