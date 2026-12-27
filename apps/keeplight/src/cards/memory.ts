/** What the player still remembers: FSRS-6, and how bright a lamp is. Times are milliseconds, as `Date.now()`. */
import {
  type Card as Fsrs,
  createEmptyCard,
  fsrs,
  generatorParameters,
  type Grade,
  Rating,
  State,
} from "ts-fsrs";

/** One card's memory, small enough to be kept for hundreds. */
export interface Memory {
  /** When the chance to know it has fallen to `KEPT`. */
  due: number;
  last: number;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  /** Known for now; false: it was just missed and comes again tonight. */
  held: boolean;
}

export type Answer = "missed" | "hard" | "good";

export const DAY = 86_400_000;
/** The chance to know a card at which its lamp calls. */
export const KEPT = 0.9;
/** A card whose lamp never went below `KEPT` for so many days is known for good. */
export const FOR_GOOD = 60;

const scheduler = fsrs(
  generatorParameters({
    request_retention: KEPT,
    enable_fuzz: false,
    // Within an evening the game decides when a lamp comes again.
    learning_steps: ["5m"],
    relearning_steps: ["5m"],
  }),
);
const GRADES: Record<Answer, Grade> = {
  missed: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
};

const unpack = (m: Memory): Fsrs => ({
  ...createEmptyCard(m.last),
  due: new Date(m.due),
  last_review: new Date(m.last),
  stability: m.stability,
  difficulty: m.difficulty,
  reps: m.reps,
  lapses: m.lapses,
  state: m.held ? State.Review : m.lapses > 0 ? State.Relearning : State.Learning,
});

/** After an answer. `before` is undefined for a card that was never asked. */
export function answered(before: Memory | undefined, answer: Answer, now: number): Memory {
  const { card } = scheduler.next(
    before ? unpack(before) : createEmptyCard(now),
    new Date(now),
    GRADES[answer],
  );
  return {
    due: card.due.getTime(),
    last: now,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    held: answer !== "missed",
  };
}

/** FSRS-6 forgets along a power of time; stability is the days until the chance is 0.9. */
const DECAY = -scheduler.parameters.w.at(-1)!;
const FACTOR = 0.9 ** (1 / DECAY) - 1;

/** The chance to know it, 0..1. */
export const recall = (m: Memory, at: number): number =>
  (1 + (FACTOR * Math.max(0, at - m.last)) / DAY / m.stability) ** DECAY;

/** 0..1, for the lamp: dark when never lit, an ember when missed, never out once it burned. */
export function brightness(m: Memory | undefined, at: number): number {
  if (!m) return 0;
  if (!m.held) return 0.12;
  return Math.max(0.15, Math.min(1, (recall(m, at) - 0.55) / 0.43));
}
