/**
 * The lost item of the day. Somebody comes to the counter and describes what they have lost; on the counter stand jars, and exactly one of
 * them fits everything that is said. The same date gives everybody the same case. A case is built from its answer: true sentences about it
 * are added until only one jar is left, and then all that are not needed are taken out again. So every sentence counts, and none is a trap.
 */
import { Chance, seedOf } from "./chance";

export const COLOURS = ["red", "amber", "green", "blue"] as const;
export const SOUNDS = ["silent", "humming", "rattling", "whispering"] as const;
export const WARMTHS = ["cold", "lukewarm", "warm"] as const;
export const LIDS = ["cork", "brass", "wax"] as const;
export const SIZES = ["small", "middling", "large"] as const;
export interface Jar {
  colour: number;
  sound: number;
  warmth: number;
  lid: number;
  size: number;
}
type Trait = keyof Jar;
const TRAITS: readonly Trait[] = ["colour", "sound", "warmth", "lid", "size"];
const KINDS: Readonly<Record<Trait, number>> = { colour: 4, sound: 4, warmth: 3, lid: 3, size: 3 };

/** Something that is said about the jar that is looked for. Jars stand in one row, from left to right. */
export type Clue =
  | { kind: "is" | "not"; trait: Trait; value: number }
  | { kind: "either"; trait: Trait; value: number; other: number }
  | { kind: "beside" | "left" | "right"; trait: Trait; value: number }
  | { kind: "end" }
  | { kind: "alone"; trait: Trait };

export interface Case {
  date: string;
  /** 1 on a Monday to 7 on a Sunday. */
  hard: number;
  person: number;
  thing: number;
  jars: Jar[];
  clues: Clue[];
  answer: number;
}
export function fits(jars: readonly Jar[], at: number, c: Clue): boolean {
  const jar = jars[at]!;
  switch (c.kind) {
    case "is":
      return jar[c.trait] === c.value;
    case "not":
      return jar[c.trait] !== c.value;
    case "either":
      return jar[c.trait] === c.value || jar[c.trait] === c.other;
    case "beside":
      return jars[at - 1]?.[c.trait] === c.value || jars[at + 1]?.[c.trait] === c.value;
    case "left":
      return jars[at + 1]?.[c.trait] === c.value;
    case "right":
      return jars[at - 1]?.[c.trait] === c.value;
    case "end":
      return at === 0 || at === jars.length - 1;
    case "alone":
      return jars.every((j, i) => i === at || j[c.trait] !== jar[c.trait]);
  }
}
export const fitting = (jars: readonly Jar[], clues: readonly Clue[]): number[] =>
  jars.map((_, i) => i).filter((i) => clues.every((c) => fits(jars, i, c)));

/** How many jars and sentences there are on each day of the week, and of which kinds. */
const DAYS: readonly { jars: number; clues: readonly [number, number]; kinds: readonly Clue["kind"][] }[] = [
  { jars: 6, clues: [2, 3], kinds: ["is", "not"] },
  { jars: 7, clues: [3, 3], kinds: ["is", "not", "either"] },
  { jars: 8, clues: [3, 4], kinds: ["not", "either", "is"] },
  { jars: 8, clues: [3, 4], kinds: ["not", "either", "beside"] },
  { jars: 9, clues: [4, 4], kinds: ["not", "either", "beside", "alone"] },
  { jars: 10, clues: [4, 5], kinds: ["not", "either", "beside", "left", "right"] },
  { jars: 12, clues: [4, 6], kinds: ["not", "either", "left", "right", "beside", "end", "alone"] },
]; // prettier-ignore

export const DATE = /^\d{4}-\d\d-\d\d$/;
/** 1 for a Monday to 7 for a Sunday. */
export const weekday = (date: string): number =>
  ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

export function caseOf(date: string, people: number, things: number): Case {
  const c = new Chance(seedOf(`lost ${date}`));
  const hard = weekday(date);
  const day = DAYS[hard - 1]!;
  const person = c.below(people);
  const thing = c.below(things);
  for (;;) {
    const jars: Jar[] = [];
    while (jars.length < day.jars) {
      const jar: Jar = { colour: c.below(4), sound: c.below(4), warmth: c.below(3), lid: c.below(3), size: c.below(3) }; // prettier-ignore
      // No two alike.
      if (!jars.some((j) => TRAITS.every((t) => j[t] === jar[t]))) jars.push(jar);
    }
    const answer = c.below(jars.length);
    const all: Clue[] = [];
    for (const kind of day.kinds) {
      if (kind === "end") {
        all.push({ kind });
        continue;
      }
      for (const trait of TRAITS) {
        if (kind === "alone") all.push({ kind, trait });
        else
          for (let value = 0; value < KINDS[trait]; value++) {
            if (kind === "either")
              for (let other = value + 1; other < KINDS[trait]; other++) all.push({ kind, trait, value, other }); // prettier-ignore
            else all.push({ kind, trait, value });
          }
      }
    }
    let clues: Clue[] = [];
    let left = jars.length;
    for (const clue of c.shuffled(all)) {
      if (left === 1) break;
      if (!fits(jars, answer, clue)) continue;
      // About one trait there is one sentence.
      if ("trait" in clue && clues.some((x) => "trait" in x && x.trait === clue.trait && x.kind === clue.kind)) continue; // prettier-ignore
      const now = fitting(jars, [...clues, clue]).length;
      if (now === left) continue;
      clues.push(clue);
      left = now;
    }
    const said = clues;
    for (const clue of said) {
      const less = clues.filter((x) => x !== clue);
      if (fitting(jars, less).length === 1) clues = less;
    }
    if (left === 1 && clues.length >= day.clues[0] && clues.length <= day.clues[1])
      return { date, hard, person, thing, jars, clues, answer };
  }
}
