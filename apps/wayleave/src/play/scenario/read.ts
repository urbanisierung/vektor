/** The scenario as the sim tells it (query 10), in words the display can use. Copies: the sim's answer does not live long. */
import { type Answer, Fault, Goal, Kit, Rule, Said, Tale } from "@vektor/wayleave-wasm";
import type { Tool } from "../hands";

export interface GoalState {
  most: boolean;
  lasting: boolean;
  now: number;
  /** Bronze, silver, gold. */
  want: number[];
  medal: number;
  held: number;
  hold: number;
  /** Last day for the next medal, 0 any. */
  by: number;
}
export interface TaleState {
  number: number;
  ended: number;
  medal: number;
  day: number;
  days: number;
  step: number;
  steps: number;
  stepPlace: { x: number; z: number; radius: number } | null;
  stepNow: number;
  stepWant: number;
  question: { n: number; until: number; prices: number[] } | null;
  locks: [number, number, number];
  purse: number;
  goals: GoalState[];
  said: { event: number; day: number }[];
}

export function readTale({ words, floats }: Answer): TaleState {
  const w = (i: number) => words[i]!;
  const f = (i: number) => floats[i]!;
  const rules = Tale.rulesF;
  const first = rules + Object.keys(Rule).length;
  const count = w(Tale.goals);
  const goals = Array.from({ length: count }, (_, i) => {
    const o = first + i * Goal.words;
    const bits = w(o + Goal.measure);
    return {
      most: Boolean((bits >> 16) & 1),
      lasting: Boolean((bits >> 17) & 1),
      now: f(o + Goal.nowF),
      want: [0, 1, 2].map((m) => f(o + Goal.wantF + m)),
      medal: w(o + Goal.medal),
      held: w(o + Goal.held),
      hold: w(o + Goal.hold),
      by: w(o + Goal.by),
    };
  });
  const news = first + count * Goal.words;
  const radius = f(Tale.stepPlaceF + 2);
  return {
    number: w(Tale.number),
    ended: w(Tale.ended),
    medal: w(Tale.medal),
    day: w(Tale.day),
    days: w(Tale.days),
    step: w(Tale.step),
    steps: w(Tale.steps),
    stepPlace: radius > 0 ? { x: f(Tale.stepPlaceF), z: f(Tale.stepPlaceF + 1), radius } : null,
    stepNow: f(Tale.stepNowF),
    stepWant: f(Tale.stepWantF),
    question: w(Tale.question)
      ? {
          n: w(Tale.question) - 1,
          until: w(Tale.questionUntil),
          prices: Array.from({ length: w(Tale.answers) }, (_, i) => f(Tale.pricesF + i)),
        }
      : null,
    locks: [w(Tale.locks), w(Tale.lockedItems), w(Tale.lockedItems + 1)],
    purse: f(rules + Rule.purse),
    goals,
    said: Array.from({ length: w(Tale.news) }, (_, i) => {
      const o = news + i * Said.words;
      return { event: w(o + Said.event), day: w(o + Said.day) };
    }),
  };
}

export function readKit({ words }: Answer) {
  const w = (i: number) => words[i]!;
  return {
    map: w(Kit.map),
    steps: w(Kit.steps),
    goals: w(Kit.goals),
    events: w(Kit.events),
    questions: w(Kit.questions),
  };
}

/** `Story::locks` in three words: roads from bit 0, zones from 8, taxes 16, the catalogue from 64. */
export function isLocked(locks: readonly [number, number, number], tool: Tool): boolean {
  const bit =
    tool.do === "road" || tool.do === "upgrade"
      ? tool.kind
      : tool.do === "zone"
        ? 8 + tool.zone
        : tool.do === "place"
          ? 64 + tool.item
          : -1;
  if (bit < 0) return false;
  const word = bit < 32 ? locks[0] : locks[bit < 96 ? 1 : 2];
  return Boolean((word >>> (bit % 32)) & 1);
}
export const taxesLocked = (locks: readonly [number, number, number]): boolean =>
  Boolean((locks[0] >>> 16) & 1);

export const loansLocked = (locks: readonly [number, number, number]): boolean =>
  Boolean((locks[0] >>> 17) & 1);
export const policiesLocked = (locks: readonly [number, number, number]): boolean =>
  Boolean((locks[0] >>> 18) & 1);

export const LOCKED = "Not available in this scenario, or not yet";

export const count = (n: number): string => (Math.round(n) || 0).toLocaleString("en");

export const fill = (text: string, now: number, want: number): string =>
  text.replaceAll("{now}", count(now)).replaceAll("{want}", count(want));

/** A goal's text with the number of the next medal in it. */
export const goalText = (
  goal: { now: number; want: readonly number[]; medal: number },
  text: string,
): string => fill(text, goal.now, goal.want[Math.min(goal.medal, 2)]!);

const SENTENCES: Readonly<Record<number, string>> = {
  [Fault.unknown]: "That cannot be done",
  [Fault.short]: "Too short",
  [Fault.outside]: "Outside the city limits",
  [Fault.water]: "Water in the way",
  [Fault.steep]: "Too steep",
  [Fault.occupied]: "Something is in the way",
  [Fault.money]: "Not enough money",
  [Fault.noRoad]: "Needs a road next to it",
  [Fault.nothing]: "Nothing here to change",
  [Fault.locked]: LOCKED,
  [Fault.council]: "The council will not pay that much at once",
  [Fault.credit]: "The bank will not lend more",
};

/** `purse`: the most one command may cost, 0 for no limit. */
export const sentenceOf = (fault: number, purse = 0): string => {
  const says = SENTENCES[fault] ?? "";
  return fault === Fault.council && purse > 0 ? `${says}: ${count(purse)} coins at most` : says;
};
