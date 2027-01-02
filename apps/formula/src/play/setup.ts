/** The setup of the player's car: what one can turn, in words, and three that are ready. Numbers as in `Desk`: -1..1, 0 is the good middle. */
import type { Desk } from "@vektor/formula-wasm";

export interface Setup {
  front: number;
  rear: number;
  height: number;
  springs: number;
  brakes: number;
  entry: number;
  exit: number;
}
export type Turn = keyof Setup;

export const MIDDLE: Readonly<Setup> = {
  front: 0,
  rear: 0,
  height: 0,
  springs: 0,
  brakes: 0,
  entry: 0,
  exit: 0,
};

/** One press on the road, and one in the garage: half a per cent of the brakes. */
export const BRAKE_STEP = 0.1;
/** As `front_brakes` in crates/formula/src/garage.rs. */
export const frontShare = (brakes: number): string => `${(56.5 + 5 * brakes).toFixed(1)} %`;

interface Row {
  key: Turn;
  label: string;
  /** What it does, and what it costs. */
  hint: string;
  step: number;
  says(v: number): string;
}
const words =
  (...of: readonly string[]) =>
  (v: number): string =>
    of[Math.round((v + 1) * 2)]!;
const WINGS = words("Very low", "Low", "Middle", "High", "Very high");
const LOCK = words("Open", "Loose", "Middle", "Tight", "Locked");

export const ROWS: readonly Row[] = [
  {
    key: "front",
    label: "Front wing",
    hint: "Higher turns in better. Costs speed, and the rear gets loose.",
    step: 0.5,
    says: WINGS,
  },
  {
    key: "rear",
    label: "Rear wing",
    hint: "Higher holds the rear in fast bends. Costs speed on straights.",
    step: 0.5,
    says: WINGS,
  },
  {
    key: "height",
    label: "Ride height",
    hint: "Lower grips more, until the floor hits the bumps.",
    step: 0.5,
    says: WINGS,
  },
  {
    key: "springs",
    label: "Springs",
    hint: "Stiffer answers faster. Softer is kinder on kerbs.",
    step: 0.5,
    says: words("Very soft", "Soft", "Middle", "Stiff", "Very stiff"),
  },
  {
    key: "brakes",
    label: "Brakes at the front",
    hint: "More is steady, but the front locks. Less turns in, but the rear may go.",
    step: BRAKE_STEP,
    says: frontShare,
  },
  {
    key: "entry",
    label: "Differential, braking",
    hint: "Tighter keeps the rear calm into the bend. Costs turning.",
    step: 0.5,
    says: LOCK,
  },
  {
    key: "exit",
    label: "Differential, throttle",
    hint: "Tighter drives both rear wheels as one. Looser turns more easily.",
    step: 0.5,
    says: LOCK,
  },
];

export const READY: readonly (readonly [name: string, hint: string, setup: Readonly<Setup>])[] = [
  ["Balanced", "Safe everywhere. The fastest where a long straight meets many bends.", MIDDLE],
  [
    "Straights",
    "Small wings: the fastest on most dry circuits. Slow in the rain, and it slides more.",
    { ...MIDDLE, front: -1, rear: -1, springs: 0.5 },
  ],
  [
    "Corners",
    "Big wings, low and soft: the fastest in the rain and between walls.",
    { ...MIDDLE, front: 0.5, rear: 1, height: -0.5, springs: -1, exit: -0.5 },
  ],
];

const KEYS = Object.keys(MIDDLE) as Turn[];
const same = (a: Setup, b: Setup): boolean => KEYS.every((k) => Math.abs(a[k] - b[k]) < 0.01);
/** Into `READY`, or -1 for the player's own. */
export const readyOf = (setup: Setup): number => READY.findIndex(([, , it]) => same(it, setup));

/** One step, on whole steps, within -1..1. */
export const turned = (v: number, by: number, step: number): number =>
  Math.max(-1, Math.min(1, Math.round((Math.round(v / step) + by) * step * 100) / 100)) + 0;

/** What was saved, or the middle where that is no number of ours. */
export function readSetup(raw: unknown): Setup {
  const from = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const out: Setup = { ...MIDDLE };
  for (const key of KEYS) {
    const v = from[key];
    if (typeof v === "number" && v >= -1 && v <= 1) out[key] = v;
  }
  return out;
}

/** Onto the car: wings, height, springs and fuel hold from the next session on. `tyre` is a `Compound`. */
export function fit(
  desk: Pick<Desk, "setup" | "wings" | "chassis" | "brakes" | "differential" | "fuel">,
  setup: Setup,
  tyre: number,
  fuel = 0,
): void {
  desk.setup(tyre, setup.front);
  desk.wings(setup.front, setup.rear);
  desk.chassis(setup.height, setup.springs);
  desk.brakes(setup.brakes);
  desk.differential(setup.entry, setup.exit);
  desk.fuel(fuel);
}
