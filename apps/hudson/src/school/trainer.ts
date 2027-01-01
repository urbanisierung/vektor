/** The landing trainer: on final again and again, help that fades with success, every landing looked at afterwards. */
import { go, hover, land } from "./demo";
import type { Help } from "./helps";
import { type Air, type Aid, type Lesson, type Step, windText } from "./lesson";
import { down, finalHints, flare, onFinal } from "./parts";
import { FEET } from "./seen";
import { STEEP } from "./ways";

export const DISTANCES = { short: 1200, usual: 2200, long: 3600 } as const;
export type Distance = keyof typeof DISTANCES;
export const WINDS = {
  calm: { from: 0, knots: 0 },
  head: { from: 0, knots: 10 },
  left: { from: -80, knots: 9 },
  right: { from: 80, knots: 9 },
  gusty: { from: -40, knots: 13, gusts: 0.5 },
} as const satisfies Record<string, Air>;
export type WindName = keyof typeof WINDS;

/** From all to nothing. What is held, and what is shown besides. */
export const LEVELS: readonly { name: string; helps: readonly Help[]; aids: readonly Aid[] }[] = [
  {
    name: "Much",
    helps: ["power", "pedals"],
    aids: ["frames", "marker", "lamps", "aim"],
  },
  { name: "Some", helps: ["pedals"], aids: ["frames", "marker", "lamps"] },
  { name: "Little", helps: [], aids: ["marker", "lamps"] },
  { name: "None", helps: [], aids: [] },
];

export interface Training {
  distance: Distance;
  wind: WindName;
  /** Index in `LEVELS`, or -1: as the landings go. */
  help: number;
}
export const usualTraining = (): Training => ({ distance: "usual", wind: "calm", help: -1 });

/** By what a best result is kept. */
export const trainingId = (aircraft: number, t: Training): string => `final-${aircraft}-${t.wind}`;

/** The level after a landing with so many points: two good ones in a row take a help away, a bad one gives one. */
export function nextLevel(level: number, before: number, now: number): number {
  if (now >= 70 && before >= 70) return Math.min(LEVELS.length - 1, level + 1);
  return now < 45 ? Math.max(0, level - 1) : level;
}

/** Never quite the same twice, and the same for the same count. */
const spread = (count: number, by: number): number => ((count * by) % 1) * 2 - 1;

/** `count`: how many landings there have been, so that each begins a little elsewhere. */
export function trainingLesson(
  aircraft: number,
  t: Training,
  level: number,
  count: number,
): Lesson {
  const { helps, aids } = LEVELS[level]!;
  const wind: Air | undefined = t.wind === "calm" ? undefined : WINDS[t.wind];
  const all: readonly Aid[] = wind ? [...aids, "wind"] : aids;
  const taught = { helps, aids: all, ...(wind && { air: wind }) };
  const far = DISTANCES[t.distance];
  const blows = wind ? ` ${windText(wind).replace(/^./, (c) => c.toUpperCase())}.` : "";
  const aside = count === 0 ? 0 : spread(count, 0.618) * far * 0.045;
  const higher = count === 0 ? 0 : spread(count, 0.382) * 45;
  const base = {
    id: trainingId(aircraft, t),
    aircraft,
    name: "Landing trainer",
    about: "",
    marked: true,
  } as const;
  if (aircraft === 2) {
    const start = far * 0.32;
    const lawn: Step = {
      say: `Down to the spot.${blows}`,
      how: "{push} a little, {power} for the height",
      way: "steep",
      from: {
        on: false,
        along: -start,
        off: aside * 0.3,
        feet: start * STEEP * FEET + higher,
        knots: 25,
        throttle: 0.5,
      },
      done: (s) => s.carried,
      hold: 1,
      patience: 150,
      hints: [
        { when: (s) => s.climb < -650, text: "Sinking fast. Lever up a little." },
        {
          when: (s) => s.along > -60 && s.rolls > 14,
          text: "Too fast, so near. Pull a little.",
        },
      ],
      fail: (s) =>
        s.along > 250 || (s.carried && Math.hypot(s.along, s.off) > 45)
          ? "That was not the spot. Again."
          : null,
      fly: (d, s) => {
        const left = go(d, s, [0, 0]);
        if (left > 6 || s.rolls > 3) hover(d, s, 10 + left * STEEP * FEET);
        else d.throttle = 0.28;
      },
      ...taught,
      helps: level === 0 ? ["power"] : [],
      aids: all.filter((a) => a !== "lamps" && a !== "aim"),
    };
    return { ...base, can: ["power", "nose", "wings"], steps: [lawn] };
  }
  const water = aircraft === 1;
  return {
    ...base,
    can: ["power", "pedals", "nose", "wings"],
    steps: [
      {
        ...down,
        say: `${water ? "The free water ahead" : "The runway ahead"}, 65 knots.${blows}`,
        from: onFinal(far, {
          off: aside,
          feet: onFinalFeet(far) + higher,
          turned: wind ? wind.from * 0.09 : 0,
        }),
        done: (s) => (water ? s.up < 60 : s.along > -150 && s.up < 90),
        hints: water ? finalHints.slice(0, 4) : finalHints,
        ...taught,
        aids: water ? all.filter((a) => a !== "lamps") : all,
      },
      {
        ...flare,
        say: "Throttle closed, look far ahead, and let her sink.",
        how: "{less}, then {pull} a little",
        show: ["throttle", "yoke"],
        // On the ground for a moment: then we look at it, and go again.
        hold: 2,
        ...taught,
        aids: all.filter((a) => a !== "frames"),
        fly: (d, s) => land(d, s),
      },
    ],
  };
}
const onFinalFeet = (far: number): number => {
  const from = onFinal(far);
  return from.on ? 0 : from.feet;
};
