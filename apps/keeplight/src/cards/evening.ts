/** One evening: which lamps the player visits, in what form each asks, and when a missed one comes again. No picture, no clock. */
import { check, writable } from "./answer";
import { type Answer, answered, DAY, type Memory, recall } from "./memory";
import type { Card, CardSet } from "./set";

export type Memories = Map<string, Memory>;
export const keyOf = (set: Pick<CardSet, "id">, card: Pick<Card, "id">): string =>
  `${set.id}/${card.id}`;

export type Form = "learn" | "gates" | "say" | "write";

export interface Question {
  key: string;
  form: Form;
  question: string;
  answer: string;
  hint?: string;
  picture?: string;
  /** The question is the card's back. */
  turned: boolean;
  /** For gates: three answers, one of them right. */
  gates?: readonly string[];
}

export const LIMITS = {
  /** Lamps that call again in an evening. */
  due: 20,
  /** New ones. */
  fresh: 8,
  /** New ones when a test is near. */
  crammed: 20,
  /** Visits between a miss, or a new card, and the next question for it. */
  pause: 3,
  /** After so many misses in an evening a card waits for tomorrow. */
  tries: 3,
};

interface Visit {
  key: string;
  set: CardSet;
  card: Card;
  stage: "new" | "ask";
  /** Counts visits: open from this one on. */
  from: number;
  misses: number;
  done: boolean;
}

export interface Tally {
  /** Lamps lit tonight, new ones among them. */
  lit: number;
  fresh: number;
  /** First tries, and how many of them were right: only cards known from other evenings. */
  asked: number;
  right: number;
  /** Most in a row. */
  best: number;
}

export interface Evening {
  readonly tally: Readonly<Tally>;
  /** Right answers in a row, now. */
  readonly run: number;
  readonly total: number;
  readonly left: number;
  /** Lamps that can be visited now. Something is always open until all are done. */
  open(): readonly string[];
  /** Whether it belongs to this evening and is not done. */
  waits(key: string): boolean;
  /** Fixed until it is answered. */
  ask(key: string): Question;
  /** For `learn`: seen. For others: the answer, or what was typed or which gate, as text. */
  answer(key: string, given: Answer | { text: string }, now: number): Answer;
}

const daysUntil = (exam: string, now: number): number => {
  const [y, m, d] = exam.split("-").map(Number) as [number, number, number];
  // The morning of that day where the player lives.
  return (new Date(y, m - 1, d, 8).getTime() - now) / DAY;
};

/** Whether its lamp calls: it has dimmed, or would have by the test. */
export function calls(set: CardSet, memory: Memory, now: number): boolean {
  if (!memory.held || memory.due <= now) return true;
  if (!set.exam) return false;
  const days = daysUntil(set.exam, now);
  if (days < 0 || days > 3 || now - memory.last < DAY / 3) return false;
  return recall(memory, now + days * DAY) < 0.95;
}

/** How many new cards of a set an evening brings: all have to burn two days before a test. */
export function freshOf(set: CardSet, unseen: number, now: number): number {
  const days = set.exam ? daysUntil(set.exam, now) : -1;
  if (days < 0) return Math.min(unseen, LIMITS.fresh);
  const evenings = Math.max(1, Math.floor(days) - 1);
  return Math.min(unseen, LIMITS.crammed, Math.max(LIMITS.fresh, Math.ceil(unseen / evenings)));
}

export function plan(
  sets: readonly CardSet[],
  memories: ReadonlyMap<string, Memory>,
  now: number,
): { due: [CardSet, Card][]; fresh: [CardSet, Card][] } {
  const awake = sets.filter((s) => !s.asleep);
  const due: [number, CardSet, Card][] = [];
  const fresh: { set: CardSet; cards: Card[]; want: number }[] = [];
  for (const set of awake) {
    const unseen: Card[] = [];
    for (const card of set.cards) {
      const m = memories.get(keyOf(set, card));
      if (!m) unseen.push(card);
      else if (calls(set, m, now)) due.push([m.held ? recall(m, now) : 0, set, card]);
    }
    if (unseen.length) fresh.push({ set, cards: unseen, want: freshOf(set, unseen.length, now) });
  }
  due.sort((a, b) => a[0] - b[0]);
  // Whose test comes first gets its new cards first; the others share the rest.
  fresh.sort((a, b) => (a.set.exam ?? "9").localeCompare(b.set.exam ?? "9"));
  const picked: [CardSet, Card][] = [];
  let room: number = LIMITS.fresh;
  for (const { set, cards, want } of fresh) {
    const take =
      want > LIMITS.fresh ? Math.min(want, LIMITS.crammed - picked.length) : Math.min(want, room);
    for (const card of cards.slice(0, Math.max(0, take))) picked.push([set, card]);
    room = Math.max(0, room - Math.max(0, take));
  }
  return { due: due.slice(0, LIMITS.due).map(([, set, card]) => [set, card]), fresh: picked };
}

const shuffle = <T>(list: T[], random: () => number): T[] => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
};

/** Three answers for gates, or null when the set has not enough different ones. */
export function gatesFor(
  set: CardSet,
  answer: string,
  side: "front" | "back",
  random: () => number,
): string[] | null {
  const wrong = new Set<string>();
  const n = Number(answer);
  if (/^\d{1,4}$/.test(answer)) {
    // Close by, or one would know by the size alone.
    const step = n > 30 ? [1, 2, 10, -1, -2, -10, 4, -4] : [1, 2, 3, -1, -2, 4];
    for (const s of shuffle(step, random))
      if (n + s >= 0 && wrong.size < 2) wrong.add(String(n + s));
  } else {
    // Those of about the same length are the hardest to tell apart.
    const others = shuffle([...new Set(set.cards.map((c) => c[side]))], random)
      .filter((t) => t.toLowerCase() !== answer.toLowerCase())
      .slice(0, 8)
      .toSorted((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length));
    for (const t of others.slice(0, 2)) wrong.add(t);
  }
  return wrong.size < 2 ? null : shuffle([answer, ...wrong], random);
}

export interface Options {
  /** False: nothing to type, for those who play with their thumbs. */
  typing: boolean;
  random?: () => number;
}

export function createEvening(
  sets: readonly CardSet[],
  memories: Memories,
  now: number,
  { typing, random = Math.random }: Options,
): Evening {
  const { due, fresh } = plan(sets, memories, now);
  const visits = new Map<string, Visit>();
  const add = ([set, card]: [CardSet, Card], stage: Visit["stage"]): void => {
    const key = keyOf(set, card);
    visits.set(key, { key, set, card, stage, from: 0, misses: 0, done: false });
  };
  for (const d of due) add(d, "ask");
  for (const f of fresh) add(f, "new");
  const asked = new Map<string, Question>();
  const tally: Tally = { lit: 0, fresh: 0, asked: 0, right: 0, best: 0 };
  /** Known before tonight. */
  const old = new Set(due.map(([set, card]) => keyOf(set, card)));
  let turn = 0;
  let run = 0;

  const waiting = (): Visit[] => [...visits.values()].filter((v) => !v.done);
  const formOf = (v: Visit, answer: string, side: "front" | "back"): [Form, string[] | null] => {
    if (v.stage === "new") return ["learn", null];
    const reps = memories.get(v.key)?.reps ?? 0;
    const young = !old.has(v.key) || reps < 2;
    const gates = young && v.misses === 0 ? gatesFor(v.set, answer, side, random) : null;
    if (gates) return ["gates", gates];
    if (typing && writable(answer) && reps % 2 === 0) return ["write", null];
    return ["say", null];
  };

  return {
    tally,
    get run() {
      return run;
    },
    total: visits.size,
    get left() {
      return waiting().length;
    },
    open() {
      const all = waiting();
      const ready = all.filter((v) => v.from <= turn);
      if (ready.length) return ready.map((v) => v.key);
      // Nothing else to do meanwhile.
      const next = Math.min(...all.map((v) => v.from));
      return all.filter((v) => v.from === next).map((v) => v.key);
    },
    waits: (key) => visits.get(key)?.done === false,
    ask(key) {
      const known = asked.get(key);
      if (known) return known;
      const v = visits.get(key);
      if (!v) throw new Error(`no visit to ${key}`);
      const { set, card } = v;
      const reps = memories.get(key)?.reps ?? 0;
      const turned = set.ask === "back" || (set.ask === "both" && reps % 2 === 1);
      const [question, answer] = turned ? [card.back, card.front] : [card.front, card.back];
      const [form, gates] = formOf(v, answer, turned ? "front" : "back");
      const q: Question = {
        key,
        form,
        question,
        answer,
        turned,
        ...(card.hint && { hint: card.hint }),
        ...(card.picture && { picture: card.picture }),
        ...(gates && { gates }),
      };
      asked.set(key, q);
      return q;
    },
    answer(key, given, at) {
      const v = visits.get(key);
      const q = asked.get(key);
      if (!v || v.done || !q) throw new Error(`nothing asked of ${key}`);
      asked.delete(key);
      turn++;
      if (q.form === "learn") {
        v.stage = "ask";
        v.from = turn + LIMITS.pause;
        return "good";
      }
      let result: Answer;
      if (typeof given === "string") result = given;
      else if (q.form === "gates") result = given.text === q.answer ? "good" : "missed";
      else result = check(given.text, q.answer);
      const first = v.misses === 0;
      if (old.has(key) && first) {
        tally.asked++;
        if (result !== "missed") tally.right++;
      }
      memories.set(key, answered(memories.get(key), result, at));
      if (result === "missed") {
        run = 0;
        v.misses++;
        v.from = turn + LIMITS.pause;
        if (v.misses >= LIMITS.tries) v.done = true;
        return result;
      }
      run++;
      tally.best = Math.max(tally.best, run);
      tally.lit++;
      if (!old.has(key)) tally.fresh++;
      v.done = true;
      return result;
    },
  };
}
