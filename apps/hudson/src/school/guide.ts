/** "What do I do now?" and "Help me land here": the instructor in free flight. No page. */
import { along, go, hover, land, speed, turn } from "./demo";
import type { Runway } from "@vektor/hudson-wasm";
import { type Field, nearestRunway, placeOn } from "./fields";
import type { Lesson, Step } from "./lesson";
import { down, flare, settleOn, stop } from "./parts";
import { FEET, type Seen, turnOf } from "./seen";
import { AIM, arrival, type Point } from "./ways";

export interface Advice {
  say: string;
  how: string;
  /** A place to land is known: the button offers it. */
  lands: boolean;
}

const three = (v: number): string => String(Math.round((v + 360) % 360) || 360).padStart(3, "0");
const kilometres = (m: number): string =>
  m < 950 ? `${Math.round(m / 100) * 100} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km`;
/** Which way to turn for a heading, in words. */
export function turnTo(from: number, to: number): string {
  const by = turnOf(to - from);
  if (Math.abs(by) < 12) return "straight ahead";
  if (Math.abs(by) > 150) return "behind you";
  return by < 0 ? "to your left" : "to your right";
}
/** Heading in degrees from where one is to a place of the field. */
export const bearingTo = (s: Seen, a: number, o: number): number =>
  s.heading - s.turned + (Math.atan2(o - s.off, a - s.along) * 180) / Math.PI;

const PLACE = ["The nearest runway", "Free water", "A free lawn"] as const;

/**
 * The one thing to do now. `s` is seen from `field`, the place to land that was found, if there is one. The first that
 * fits counts: what is urgent stands first.
 */
export function advise(s: Seen, aircraft: number, field: Field | null, task: string): Advice {
  const lands = field !== null && !s.carried;
  const tell = (say: string, how: string): Advice => ({ say, how, lands });
  if (s.carried) {
    if (!s.engine) return tell("You stand safely. First wake the engine.", "{engine}");
    if (aircraft === 2) return tell("Raise the lever, and she lifts off. That is all.", "{more}");
    if (s.brake) return tell("The parking brake holds you. Let it go.", "{parking}");
    if (s.throttle < 0.9)
      return tell(
        aircraft === 1
          ? "Point her along the open water, then full power."
          : "Point her along the runway, then full throttle.",
        "{pedals} to steer, {more}",
      );
    return tell("Keep straight. At 55 knots pull gently.", "{pedals}, then {pull}");
  }
  if (!s.engine && aircraft < 2)
    return tell(
      "You are a glider now. 68 knots takes you furthest. The engine may start again.",
      "{engine}; {push} a little",
    );
  if (aircraft < 2 && (s.stall > 0.7 || s.knots < 56))
    return tell("Too slow! Nose down, then full power.", "{push} a little, {more}");
  if (Math.abs(s.bank) > 50) return tell("That is a steep bank. Level the wings first.", "{letgo}");
  if (s.climb < -1200) return tell("You sink fast. Lift the nose, gently.", "{pull}");
  if (aircraft < 2 && s.up < 400)
    return tell("Low. Full power, climb to 1,000 feet, then we talk.", "{more}, {pull} a little");
  if (s.knots > 125 && aircraft < 2)
    return tell("Fast. Power back to two thirds, and she calms down.", "{less}");
  const well = `All is well: ${Math.round(s.up / 100) * 100} feet, ${Math.round(s.knots)} knots.`;
  const next = task ? ` "${task}" goes on.` : "";
  if (!field)
    return tell(
      `${well}${next} ${aircraft === 0 ? "No runway in this place: enjoy the air." : aircraft === 1 ? "No free water near." : "No free lawn near."}`,
      "",
    );
  const to = bearingTo(s, 0, 0);
  const far = kilometres(Math.hypot(s.along, s.off));
  return tell(
    `${well}${next} ${PLACE[aircraft]} lies ${far} ${turnTo(s.heading, to)}, heading ${three(to)}.`,
    "",
  );
}

const away = (s: Seen): number => Math.hypot(s.along, s.off);

const lined = (s: Seen): boolean =>
  s.along < -900 && Math.abs(s.off) < 220 && Math.abs(s.turned + s.drift) < 35;

/** From wherever one is down to a field, one step at a time. `clear`: metres above the field that are free there. */
export function landHere(
  aircraft: number,
  field: Field,
  clear: (along: number, off: number) => number,
): Lesson {
  const base = {
    id: "guide",
    aircraft,
    name: "Landing here",
    about: "",
    free: true,
    marked: true,
  } as const;
  const lift = (p: Point): Point => [p[0], p[1], Math.max(p[2], clear(p[0], p[1]))];
  if (aircraft === 2) {
    return {
      ...base,
      steps: [
        {
          live: true,
          say: (_, s) =>
            `The lawn lies ${turnTo(s.heading, bearingTo(s, 0, 0))}, ${kilometres(away(s))}. Come closer, slower and lower.`,
          how: "{steer}, {power} for the height",
          aids: ["frames", "marker"],
          way: (_, s) => {
            const up = Math.max(45, s.feet / FEET);
            const part = (share: number, high: number): Point =>
              lift([s.along * share, s.off * share, high]);
            return away(s) > 400
              ? [part(1, up), part(300 / away(s), 45), [0, 0, 12]]
              : [part(1, up), [0, 0, 12]];
          },
          patience: 90,
          done: (s) => away(s) < 25 && s.up < 110,
          hints: [
            { when: (s) => s.climb < -900, text: "You sink fast. Raise the lever." },
            { when: (s) => away(s) < 250 && s.rolls > 40, text: "Too fast. Pull back a little." },
          ],
          fly: (d, s) => {
            const far = go(d, s, [0, 0]);
            hover(d, s, Math.min(Math.max(60, s.feet), 25 + far * 0.32));
          },
        },
        {
          say: "Stand still over it, then lower the lever, gently.",
          how: "{letgo}, then {less}",
          done: (s) => s.carried && s.rolls < 2,
          hold: 1,
          good: "Down. Mind the daisies.",
          hints: [
            { when: (s) => s.rolls > 8 && s.up < 60, text: "Still moving. Stick against it." },
            { when: (s) => s.climb < -500, text: "Slower. Raise the lever a little." },
          ],
          fly: (d, s) => {
            const far = s.carried ? 0 : go(d, s, [0, 0]);
            if (far > 12) hover(d, s, 30);
            else d.throttle = 0.28;
          },
        },
      ],
    };
  }
  const water = aircraft === 1;
  const come: Step = {
    live: true,
    say: (_, s, t) => {
      const next = t.way?.points[Math.min(t.way.points.length - 1, t.way.next + 2)];
      if (!next) return "I look for a good way in.";
      const to = bearingTo(s, next[0], next[1]);
      const by = turnOf(to - s.heading);
      const feet = Math.round((next[2] * FEET) / 100) * 100;
      const high = s.feet > feet + 250 ? "down" : s.feet < feet - 250 ? "climb" : "stay";
      const height =
        high === "stay"
          ? `Stay at ${feet} feet`
          : `${high === "down" ? "Down" : "Climb"} to ${feet} feet`;
      return `${Math.abs(by) < 12 ? "Straight on" : by < 0 ? "Turn left" : "Turn right"}, heading ${three(to)}. ${height}, 90 knots.`;
    },
    how: "{steer}, along the frames",
    show: ["heading"],
    aids: ["frames", "marker"],
    way: (f, s) => arrival(s.along, s.off, s.feet / FEET, f).map(lift),
    patience: 400,
    can: ["power", "nose", "wings"],
    done: (s) => lined(s),
    good: water ? "The free water lies ahead." : "The runway lies ahead.",
    hints: [
      { when: (s) => s.knots < 62, text: "Slow. Lower the nose a little." },
      { when: (s) => s.up < 250, text: "Low. Add power, and climb." },
      { when: (s) => Math.abs(s.bank) > 45, text: "That is steep. Take half of it out." },
      { when: (s) => s.knots > 120, text: "Fast. Less power." },
    ],
    fly: (d, s, t) => {
      if (t.way) along(d, s, t.way);
      else turn(d, s, 0);
      speed(d, s, s.along < AIM && Math.abs(s.turned) < 60 ? 75 : 90, 0.55);
    },
  };
  // Without a fail nothing is flown again: a bad approach becomes a go-around, in words.
  const around = {
    when: (s: Seen) => s.along > Math.min(700, field.long * 0.5) && s.up > 60,
    text: "Too far along. Full power, climb, and ask me again.",
  };
  return {
    ...base,
    steps: [
      come,
      {
        ...down,
        say: water
          ? "Flaps down, 65 knots. Throttle for the height, wheel for the aim."
          : "Flaps down, 65 knots. Two white lamps, two red.",
        how: "{flaps}, {power}",
        aids: water ? ["frames", "marker"] : ["frames", "marker", "lamps"],
        hints: [around, ...(down.hints ?? [])],
        done: water ? (s) => s.up < 90 : down.done,
      },
      ...(water
        ? [
            {
              ...flare,
              say: "Throttle closed, nose a little up, and wait for the water.",
              how: "{less}, then {pull} a little",
              hints: [around],
            } satisfies Step,
          ]
        : [settleOn, { ...flare, hints: [around, ...(flare.hints ?? [])] }]),
      water
        ? {
            say: "Let her swim until she is quiet.",
            how: "{less}",
            done: (s: Seen) => s.carried && s.rolls < 8,
            hold: 1,
            fly: (d, s: Seen) => land(d, s),
          }
        : stop,
    ],
  };
}

/** Where to land from here: a runway for the Kite, water for the Heron, a lawn for the Wasp; null: nowhere near. */
export function havenOf(
  lie: Lie & { runways(): readonly Runway[] },
  aircraft: number,
  x: number,
  z: number,
  heading: number,
  wind: readonly [number, number],
): Field | null {
  if (aircraft === 0) return nearestRunway(lie.runways(), x, z, wind);
  return aircraft === 1 ? freeWater(lie, x, z, heading, wind) : freeSpot(lie, x, z, heading);
}
/** For `landHere`: over roofs and hills on the way, low only where one lands. */
export function clearOver(lie: Lie, to: Field): (a: number, o: number) => number {
  const base = lie.ground(to.x, to.z);
  return (a, o) => {
    if (Math.abs(o) < 150 && a > -2200) return 0;
    const [x, z] = placeOn(to, a, o);
    return lie.solid(x, z) - base + 110;
  };
}

/** What a search for a place asks of the city. */
export interface Lie {
  /** `Area`: 1 is water, 13 a runway. */
  cover(x: number, z: number): number;
  ground(x: number, z: number): number;
  top(x: number, z: number): number;
  /** As `top`, with bridges and towers; dearer. */
  solid(x: number, z: number): number;
}
const WATER = 1;
/** Water that is free: metres long, half as wide, and how low everything before it must be per metre. */
const LONG = 1300;
const HALF = 60;
const LOW = 0.05;

/** Free water for the Heron, the nearest that one can reach against the wind. `wind`: where the air goes. */
export function freeWater(
  lie: Lie,
  x: number,
  z: number,
  heading: number,
  wind: readonly [number, number],
): Field | null {
  let best: Field | null = null;
  let least = Infinity;
  const blows = Math.hypot(wind[0], wind[1]);
  for (let k = 0; k < 8; k++) {
    // Against the wind first; without one the way that one flies.
    const h = (blows > 2 ? Math.atan2(-wind[0], wind[1]) : heading) + (k * Math.PI) / 4;
    const [s, c] = [Math.sin(h), Math.cos(h)];
    const back =
      blows > 2 ? (k > 2 && k < 6 ? 6000 : Math.min(k, 8 - k) * 700) : Math.min(k, 8 - k) * 250;
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const [fx, fz] = [x + i * 900, z + j * 900];
        const [dx, dz] = [x - fx, z - fz];
        const [a, o] = [dx * s - dz * c, dx * c + dz * s];
        const way = Math.hypot(a + 2400, o) + back;
        if (way >= least || !freeAt(lie, fx, fz, s, c)) continue;
        least = way;
        best = {
          name: "free water",
          x: fx,
          z: fz,
          heading: ((h % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
          long: LONG,
          side: o < 0 ? -1 : 1,
          trip: [],
        };
      }
  }
  return best;
}
function freeAt(lie: Lie, x: number, z: number, s: number, c: number): boolean {
  const base = lie.ground(x, z);
  for (let a = 0; a <= LONG; a += 90)
    for (const o of [-HALF, 0, HALF]) {
      const [px, pz] = [x + s * a + c * o, z - c * a + s * o];
      if (lie.cover(px, pz) !== WATER || lie.top(px, pz) > base + 2) return false;
      if (a % 180 === 0 && lie.solid(px, pz) > base + 2) return false;
    }
  for (let a = 100; a <= 1500; a += 100)
    for (const o of [-40, 0, 40])
      if (lie.solid(x - s * a + c * o, z + c * a + s * o) > base + 4 + a * LOW) return false;
  return true;
}

/** Level, free ground for the Wasp, the nearest one ahead or around. */
export function freeSpot(lie: Lie, x: number, z: number, heading: number): Field | null {
  for (let far = 150; far <= 2400; far += 75) {
    const steps = Math.max(8, Math.round(far / 45));
    for (let i = 0; i < steps; i++) {
      // Ahead first, then further and further round.
      const aside = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI * 2) / steps;
      const h = heading + aside;
      const [px, pz] = [x + Math.sin(h) * far, z - Math.cos(h) * far];
      if (!level(lie, px, pz, 16)) continue;
      return {
        name: "a free lawn",
        x: px,
        z: pz,
        heading: ((h % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
        long: 30,
        side: 1,
        trip: [],
      };
    }
  }
  return null;
}
function level(lie: Lie, x: number, z: number, wide: number): boolean {
  const high = lie.ground(x, z);
  for (let i = 0; i < 17; i++) {
    const r = i === 0 ? 0 : i < 9 ? wide * 0.5 : wide;
    const [px, pz] = [x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r];
    const at = lie.ground(px, pz);
    if (Math.abs(at - high) > 1 || lie.top(px, pz) > at + 0.5) return false;
    if (lie.cover(px, pz) === WATER || lie.solid(px, pz) > at + 0.5) return false;
  }
  return true;
}
