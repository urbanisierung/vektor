/** All lessons, and in which order one learns: for the menu, the card and the tests. */
import { HERON } from "./heron";
import { KITE } from "./kite";
import type { Lesson } from "./lesson";
import { WASP } from "./wasp";

export type { Aid, Air, From, Hint, Lesson, Step, Tally } from "./lesson";

export const LESSONS: readonly Lesson[] = [...KITE, ...HERON, ...WASP];

export const lessonsFor = (aircraft: number): Lesson[] =>
  LESSONS.filter((l) => l.aircraft === aircraft);

/** The skills of the menu: what belongs together, and what one can already before it. */
export interface Skill {
  name: string;
  lessons: readonly string[];
}
export const SKILLS: readonly (readonly Skill[])[] = [
  [
    { name: "First steps", lessons: ["kite-first", "kite-cockpit", "kite-takeoff"] },
    { name: "In the air", lessons: ["kite-level", "kite-turns", "kite-slow"] },
    { name: "Down again", lessons: ["kite-landing", "kite-circuit"] },
    {
      name: "When things go differently",
      lessons: ["kite-around", "kite-cross", "kite-stall", "kite-glide"],
    },
    { name: "Out on your own", lessons: ["kite-way", "kite-alone", "kite-check"] },
  ],
  [
    { name: "Boat and aeroplane", lessons: ["heron-takeoff", "heron-landing"] },
    { name: "Captain", lessons: ["heron-waves", "heron-check"] },
  ],
  [
    { name: "Standing in the air", lessons: ["wasp-hover", "wasp-fly"] },
    { name: "Coming down", lessons: ["wasp-landing", "wasp-taxi", "wasp-spot"] },
    { name: "Out on your own", lessons: ["wasp-check"] },
  ],
];

/** The first that is still to be learned, in this order, or null: all done. */
export const nextOf = (aircraft: number, learned: (id: string) => boolean): Lesson | null =>
  lessonsFor(aircraft).find((l) => !learned(l.id)) ?? null;
