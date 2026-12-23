import { Flag } from "@vektor/longshadow-wasm";
import { type Reading, READINGS, reading } from "../rules";
import { Told } from "../told";
import type { Choice, FlagId, Node, Spot, When } from "../types";

export const asked = (r: Reading): FlagId => Told.asked + READINGS.indexOf(r);
export const out = (r: Reading): FlagId => Told.out + READINGS.indexOf(r);

/** In the valley all day, at the table on the green in the evening. */
export const day = (spot: Spot, home: Spot): (Spot & { when?: When })[] => [
  { ...home, when: { has: [Flag.EVENING] } },
  spot,
];

/** Index of a lamp in `Flag.LAMPS`. */
export const LAMP = {
  bram: 0,
  nettie: 1,
  corvin: 2,
  halla: 3,
  emmet: 4,
  jory: 5,
  marit: 6,
  dov: 7,
  aune: 8,
  pim: 9,
} as const;
/** Index in `Told.signal`. */
export const KNOWS = { bram: 0, nettie: 1, jory: 2, corvin: 3, halla: 4, dov: 5 } as const;

export const askLamp = (who: keyof typeof LAMP): Choice => ({
  text: "I need a lamp, for the road through Sallow.",
  when: { has: [asked("lamps")], not: [Flag.LAMPS + LAMP[who], reading("lamps")] },
  to: "lamp",
});
export const giveLamp = (who: keyof typeof LAMP, ...say: string[]): Node => ({
  say,
  sets: [Flag.LAMPS + LAMP[who]],
});
export const tellSignal = (who: keyof typeof KNOWS): Choice => ({
  text: "If the lighthouse flashes once, long: it is time.",
  when: { has: [asked("warning")], not: [Told.signal + KNOWS[who]] },
  to: "signal",
});
export const knowSignal = (who: keyof typeof KNOWS, ...say: string[]): Node => ({
  say,
  sets: [Told.signal + KNOWS[who]],
});
export const BYE: Choice = { text: "I must go on." };
