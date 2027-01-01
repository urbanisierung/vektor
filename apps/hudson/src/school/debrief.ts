/** After a landing: what was flown against what would have been ideal, and the one thing to do better next time. */
import type { Air } from "./lesson";
import { FEET, type Seen, turnOf } from "./seen";
import { AIM, glide, STEEP } from "./ways";

/** One place of the way every so many seconds, at most so many. */
const EVERY = 0.4;
const MOST = 600;
const STRIDE = 3;
/** Metres in one frame that nobody flies: one has been put there. */
const PUT = 80;

export interface Landing {
  aircraft: number;
  /** Metres from the start of the field and right of its middle, where it touched. */
  along: number;
  off: number;
  /** Feet a minute downwards, knots, degrees that the nose looked aside of the way. */
  sink: number;
  knots: number;
  aside: number;
  /** Shares: gentle, place, speed, straightness. By the field of the lesson, where the sim takes the nearest runway. */
  marks: readonly number[];
  /** Metres along, aside and up, `STRIDE` a place. */
  way: Float32Array;
  air: Air | null;
  /** Without the engine: there is no ideal way down then. */
  glided: boolean;
  /** The instructor flew it: looked at, but not counted. */
  shown: boolean;
}

/** Watches a flight and keeps the way to its last touch. No allocation while it flies. */
export function createRecorder() {
  const way = new Float32Array(MOST * STRIDE);
  let count = 0;
  let wait = 0;
  let was = true;
  let air = 0;
  let sink = 0;
  const touch = { along: 0, off: 0, sink: 0, knots: 0, aside: 0, glided: false, shown: false };
  let touched = false;
  let last = 0;
  const reset = (): void => {
    count = wait = air = sink = 0;
    touched = false;
    was = true;
  };
  return {
    get touched(): boolean {
      return touched;
    },
    /** One has been put somewhere: the way begins there. */
    reset,
    update(s: Seen, dt: number, shown = false): void {
      if (Math.abs(s.along - last) > PUT) reset();
      last = s.along;
      if (s.carried && !was && air > 2) {
        touch.along = s.along;
        touch.off = s.off;
        touch.sink = sink;
        touch.knots = s.knots;
        touch.aside = turnOf(s.drift);
        touch.glided = !s.runs;
        touch.shown = shown;
        touched = true;
      }
      was = s.carried;
      if (s.carried) {
        air = 0;
        return;
      }
      air += dt;
      // Of the last moment before it touches.
      sink += (Math.max(0, -s.climb) - sink) * Math.min(1, dt * 8);
      if ((wait -= dt) > 0) return;
      wait = EVERY;
      if (count === MOST) {
        way.copyWithin(0, MOST * STRIDE - (MOST / 2) * STRIDE);
        count = MOST / 2;
      }
      way[count * STRIDE] = s.along;
      way[count * STRIDE + 1] = s.off;
      way[count * STRIDE + 2] = s.feet / FEET;
      count++;
    },
    landing(aircraft: number, wind: Air | null): Landing | null {
      if (!touched) return null;
      return {
        aircraft,
        ...touch,
        marks: marksOf(aircraft, touch),
        way: way.slice(0, count * STRIDE),
        air: wind,
      };
    },
  };
}
export type Recorder = ReturnType<typeof createRecorder>;

const share = (v: number): number => Math.max(0, Math.min(1, v));
/** What a touch is worth. */
export function marksOf(
  aircraft: number,
  t: Pick<Landing, "along" | "off" | "sink" | "knots" | "aside">,
): number[] {
  const gentle = share(1 - (t.sink - 170) / 500);
  const side = Math.abs(t.off);
  const place =
    aircraft === 2
      ? share(1 - (Math.hypot(t.along, t.off) - 3) / 30)
      : aircraft === 1
        ? share(1 - (side - 15) / 90)
        : share(1 - (Math.abs(t.along - AIM - 100) - 170) / 350) * share(1 - (side - 4) / 22);
  const speed =
    aircraft === 2
      ? share(1 - (t.knots - 2) / 12)
      : share(1 - (t.knots - 67) / 22) * share(1 - (46 - t.knots) / 12);
  return [gentle, place, speed, share(1 - (Math.abs(t.aside) - 3) / 14)];
}

export const meanOf = (marks: ArrayLike<number>): number =>
  (marks[0]! + marks[1]! + marks[2]! + marks[3]!) / 4;

/** "A good landing." and the one thing to do better, if there is one. */
export function verdict(marks: ArrayLike<number>, aircraft: number): string {
  const mean = meanOf(marks);
  const first =
    mean > 0.88 ? "A landing to frame." : mean > 0.65 ? "A good landing." : "Down in one piece.";
  const least = [0, 1, 2, 3].reduce((a, b) => (marks[b]! < marks[a]! ? b : a));
  if (mean > 0.88 || marks[least]! > 0.85) return first;
  const more = [
    "Next time let her sink more slowly at the end, it was firm.",
    aircraft === 0
      ? "Next time aim closer to the start of the runway and its middle."
      : "Next time come down closer to the middle.",
    aircraft === 2
      ? "Next time stand quite still before you touch."
      : "Next time watch the speed at the end: 60 to 65 knots.",
    "Next time point her straight ahead before she touches.",
  ][least]!;
  return `${first} ${more}`;
}

/** Metres above the ideal way that are worth a word. */
const HIGH = 28;

/** The one thing to do better, by what was flown; "" when there is nothing worth a word. */
export function advice(l: Landing): string {
  if (l.aircraft === 2) {
    if (l.sink > 260) return "Raise the lever a little in the last metre. It was firm.";
    if (Math.hypot(l.along, l.off) > 12)
      return "Stop above the spot first, then go down. Not both at once.";
    return "";
  }
  const water = l.aircraft === 1;
  const long = l.along - AIM;
  // The first that is far out, in the order in which one sets things right.
  const steepest = l.glided ? 0 : highest(l);
  if (l.sink > 330) return "Pull a little sooner. She came down firmly.";
  if (!water && l.along < 40)
    return l.glided
      ? "You came in short. Without an engine, turn in sooner: height is all you have."
      : "You came in short. When the lamps turn red, add power at once.";
  if (!water && long > 330)
    return l.glided
      ? "She floated long. Flaps sooner: without the engine they are your brake."
      : steepest > HIGH
        ? "You were high all the way, so she floated long. Power off when three lamps are white."
        : l.knots > 66
          ? "She floated far, for she was fast. Aim for 65 knots over the threshold."
          : "She floated. Close the throttle a little earlier.";
  if (l.knots > 74) return "Fast. 65 knots on the way down, and the flaps all the way out.";
  if (Math.abs(l.off) > (water ? 40 : 9))
    return `You touched ${Math.round(Math.abs(l.off))} metres ${l.off < 0 ? "left" : "right"} of the middle. Line up early, then only tiny touches.`;
  if (Math.abs(l.aside) > 5)
    return `The nose looked aside. A little ${l.aside < 0 ? "left" : "right"} pedal just before she touches.`;
  if (steepest > HIGH) return "A little high on the way down. Take the power off sooner.";
  if (steepest < -18) return "A little low on the way down. Two red lamps, not three.";
  return "";
}
/** The furthest off the ideal height between 1150 and 300 metres before the field, metres. */
function highest(l: Landing): number {
  let most = 0;
  for (let i = 0; i < l.way.length; i += STRIDE) {
    const a = l.way[i]!;
    if (a < -1150 || a > -300) continue;
    const off = l.way[i + 2]! - glide(a);
    if (Math.abs(off) > Math.abs(most)) most = off;
  }
  return most;
}

/** Out of a hundred. */
export const points = (marks: ArrayLike<number>): number => Math.round(meanOf(marks) * 100);
export const stars = (mark: number): string => {
  const n = mark >= 88 ? 3 : mark >= 70 ? 2 : mark >= 45 ? 1 : 0;
  return "★".repeat(n) + "☆".repeat(3 - n);
};

const W = 320;
const SIDE = 84;
const TOP = 46;

/** The way from the side and from above, the ideal one dashed: an SVG of fixed size that scales. */
export function picture(l: Landing, long: number): string {
  const from = l.aircraft === 2 ? -420 : -2200;
  const to = l.aircraft === 2 ? 60 : Math.max(700, Math.min(long, l.along + 200));
  const ideal = (a: number): number => (l.aircraft === 2 ? Math.max(0, -a) * STEEP : glide(a));
  const x = (a: number): number => ((a - from) / (to - from)) * W;
  const high = ideal(from) * 1.55;
  const y = (up: number): number => SIDE - 10 - (Math.max(0, up) / high) * (SIDE - 16);
  /** Metres aside that fill half the strip. */
  const wide = l.aircraft === 2 ? 60 : 130;
  const z = (off: number): number =>
    SIDE + TOP / 2 + (Math.max(-1, Math.min(1, off / wide)) * TOP) / 2;
  let side = "";
  let top = "";
  for (let i = 0; i < l.way.length; i += STRIDE) {
    const a = l.way[i]!;
    if (a < from || a > to) continue;
    side += `${side ? "L" : "M"}${x(a).toFixed(1)} ${y(l.way[i + 2]!).toFixed(1)}`;
    top += `${top ? "L" : "M"}${x(a).toFixed(1)} ${z(l.way[i + 1]!).toFixed(1)}`;
  }
  const meets = l.aircraft === 2 ? 0 : AIM;
  const half = l.aircraft === 2 ? 5 : 23;
  const field = l.aircraft === 1 ? "sc-water" : "sc-field";
  const begins = l.aircraft === 2 ? -30 : 0;
  const strip = `<rect class="${field}" x="${x(begins).toFixed(1)}" width="${(x(to) - x(begins)).toFixed(1)}"`;
  return `<svg class="sc-path" viewBox="0 0 ${W} ${SIDE + TOP}" role="img" aria-label="Your way down, from the side and from above">
${strip} y="${SIDE - 10}" height="3"/>${strip} y="${(z(-half) || 0).toFixed(1)}" height="${(z(half) - z(-half)).toFixed(1)}"/>
<path class="sc-ideal" d="M0 ${y(ideal(from)).toFixed(1)}L${x(meets).toFixed(1)} ${SIDE - 10}M0 ${z(0)}H${W}"/>
<path class="sc-flown" d="${side}${top}"/>
<circle class="sc-touch" cx="${x(l.along).toFixed(1)}" cy="${SIDE - 10}" r="3.5"/><circle class="sc-touch" cx="${x(l.along).toFixed(1)}" cy="${z(l.off).toFixed(1)}" r="3.5"/>
<text x="4" y="11">from the side</text><text x="4" y="${SIDE + TOP - 3}">from above</text></svg>`;
}

/** What is said beside the picture. */
export function facts(l: Landing, metric: boolean): [name: string, value: string][] {
  const feet = (m: number): string =>
    metric ? `${Math.round(m)} m` : `${Math.round((m * FEET) / 10) * 10} ft`;
  const where =
    l.aircraft === 2
      ? ["From the spot", feet(Math.hypot(l.along, l.off))]
      : ["Touched after", feet(Math.max(0, l.along))];
  const side =
    Math.abs(l.off) < 1.5 ? "on it" : `${feet(Math.abs(l.off))} ${l.off < 0 ? "left" : "right"}`;
  return [
    where as [string, string],
    ["Sink rate", `${Math.round(l.sink / 10) * 10} ft/min`],
    ["Speed", metric ? `${Math.round(l.knots * 1.852)} km/h` : `${Math.round(l.knots)} kt`],
    ...(l.aircraft === 2 ? [] : [["Middle line", side] as [string, string]]),
  ];
}
