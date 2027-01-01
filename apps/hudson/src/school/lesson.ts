/** What a lesson is made of. No page, no sim. */
import type { Doing } from "./demo";
import type { Field } from "./fields";
import type { Help } from "./helps";
import { KNOTS, type Seen } from "./seen";
import type { Follow, Point, WayName } from "./ways";

/** Where a step begins when it has to be flown again: on the ground, or in the air. */
export type From =
  | { on: true; engine: boolean; brake: boolean }
  | {
      on: false;
      along: number;
      off?: number;
      feet: number;
      /** Degrees to the right of the field's direction. */
      turned?: number;
      knots: number;
      flaps?: number;
      throttle: number;
    };

/**
 * What a pilot has to feel, made visible: where one really goes, the place on the ground that stays still in the
 * window, the lamps beside the runway, the frames of a way, the wing in the air, the wind, a named place, the spot
 * under a helicopter.
 */
export type Aid = "marker" | "aim" | "lamps" | "frames" | "wing" | "wind" | "mark" | "spot";

/** Wind on the ground: from where, degrees to the right of the field's direction, so 0 is a head wind. */
export interface Air {
  from: number;
  knots: number;
  gusts?: number;
}

/** What a step remembers. */
export interface Tally {
  /** Seconds since it began. */
  time: number;
  /** As it was when the step began. */
  feet: number;
  heading: number;
  /** Bits of what was tried already. */
  tried: number;
  /** Degrees turned since the step began, right is more. */
  round: number;
  /** An element of the cockpit that was looked up, or "" ; the way being flown. */
  asked: string;
  way: Follow | null;
}

export interface Hint {
  when(s: Seen, t: Tally, f: Field): boolean;
  text: string;
}

export interface Step {
  /** One or two short sentences. `live`: said anew twice a second. */
  say: string | ((f: Field, s: Seen, t: Tally) => string);
  live?: true;
  /** What the hands do, see `howFor`. */
  how?: string;
  /** Elements of the cockpit that are marked. */
  show?: readonly string[];
  /** Done by reading: goes on with a button. */
  read?: true;
  done(s: Seen, t: Tally, f: Field): boolean;
  /** Seconds for which `done` must hold. */
  hold?: number;
  /** A word of praise, else "Good.". */
  good?: string;
  /** The first that fits is said. */
  hints?: readonly Hint[];
  /** Words for why it has to be flown again, or null. */
  fail?(s: Seen, t: Tally, f: Field): string | null;
  from?: From | ((f: Field) => From);
  /** One is put there also when the step is reached, not only when it is flown again. */
  jump?: true;
  way?: WayName | ((f: Field, s: Seen) => readonly Point[]);
  /** What the instructor holds from the start of the step, as long as the learner does not take it. */
  helps?: readonly Help[];
  /** What may be held when it goes wrong; the lesson's if left out. */
  can?: readonly Help[];
  aids?: readonly Aid[];
  /** The place that `mark` names. */
  goal?(f: Field): { name: string; along: number; off: number };
  /** Rudders instead of wishes, also while it is shown. */
  raw?: true;
  /** The engine has stopped and does not start. */
  quiet?: true;
  air?: Air;
  /** Seconds after which the instructor lends a hand without being asked. */
  patience?: number;
  fly(d: Doing, s: Seen, t: Tally, f: Field): void;
}

export interface Lesson {
  id: string;
  /** `Aircraft`. */
  aircraft: number;
  name: string;
  about: string;
  /** Minutes, as the menu says it. */
  minutes?: number;
  /** The controls are the rudders. */
  real?: true;
  /** Ends on the ground, and the landing is judged. */
  marked?: true;
  /** A flight without help: hints are counted, not said, and the licence stands at its end. */
  check?: true;
  /** Out in the city: nothing is flown again, one is never put anywhere. */
  free?: true;
  can?: readonly Help[];
  steps: readonly Step[];
}

/** Wind grows with height: what blows on a runway is this share of what blows 300 m up, where the sim wants it. */
const LOW = 0.473;
/** As `Pilot.wind` takes it: where the air goes, x and z, metres per second 300 m up. */
export function windOf(air: Air | null | undefined, field: Field, out: [number, number]) {
  out[0] = out[1] = 0;
  if (!air) return out;
  const speed = air.knots / KNOTS / LOW;
  const from = field.heading + (air.from * Math.PI) / 180;
  out[0] = -Math.sin(from) * speed;
  out[1] = Math.cos(from) * speed;
  return out;
}
/** "10 knots from the left" */
export function windText({ from, knots }: Air): string {
  if (knots === 0) return "calm";
  const side = ((((from + 180) % 360) + 360) % 360) - 180;
  const where =
    Math.abs(side) < 25
      ? "ahead"
      : Math.abs(side) > 155
        ? "behind"
        : Math.abs(side) < 65
          ? `ahead on the ${side < 0 ? "left" : "right"}`
          : `the ${side < 0 ? "left" : "right"}`;
  return `${knots} knots from ${where}`;
}
