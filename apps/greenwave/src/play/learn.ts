/** "Learn to play": eight steps in the street that watch what the driver does, and what the page of keys says. docs/plan/learn.md */
import { Button, Car, CARS, type Desk, Own, Phase, placeOf, Word } from "@vektor/greenwave-wasm";
import {
  type Cap,
  type Coach,
  type CoachStep,
  type Controls,
  createCoach,
  during,
  keyLabels,
  type KeyRow,
  type Sim,
} from "@vektor/shell";
import { type Course, SPACING } from "../course/course";
import { KEYS } from "./keys";

export type Key = keyof typeof KEYS;

const PAD: Partial<Record<Key, string>> = {
  go: "RT",
  brake: "LT",
  left: "Left stick",
  right: "Left stick",
  boost: "A",
  drift: "B",
  reset: "Y",
};
const TOUCH: Partial<Record<Key, string>> = {
  brake: "Brake",
  left: "Drag left",
  right: "Drag right",
  boost: "Boost",
  drift: "Drift",
  reset: "Reset",
  camera: "View",
  pause: "Pause",
};
const cap = (key: Key): Cap => ({ keys: keyLabels(KEYS[key]), pad: PAD[key], touch: TOUCH[key] });

export interface Row extends KeyRow {
  key?: Key;
}
const row = (key: Key, what: string): Row => ({ key, what, ...cap(key) });
export function keyGroups(): { title: string; rows: Row[] }[] {
  return [
    {
      title: "Driving",
      rows: [
        row("go", "Drive"),
        row("brake", "Brake, then reverse"),
        row("left", "Steer left"),
        row("right", "Steer right"),
        row("boost", "Hold: boost, charged by green lights"),
        row("drift", "Handbrake: the tail slides"),
      ],
    },
    {
      title: "Everything else",
      rows: [
        row("reset", "Back on the road"),
        row("camera", "From behind or from inside"),
        row("back", "Hold: look back"),
        row("pause", "Pause"),
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

export interface LessonDeps {
  sim: Pick<Sim, "floats" | "words">;
  desk: Pick<Desk, "race" | "put">;
  course: Pick<Course, "points">;
  /** What the player asks for. */
  hands: Readonly<Controls>;
}

/** m/s: 100 km/h. */
const QUICK = 28;
/** Metres before the end of the road where the lesson goes back to the start: the finish is 150 m before it. */
const END = 400;
/** Of the rivals: slower than any in a real race. */
const EASY = -1;

export function lessonSteps({ sim, desk, course, hands }: LessonDeps): CoachStep[] {
  const { floats, words } = sim;
  const length = (course.points.length - 1) * SPACING;
  const speed = (): number => Math.hypot(floats[Car.vel]!, floats[Car.vel + 2]!);
  /** Radians between where the car points and where it goes. */
  const slide = (): number => {
    const x = floats[Car.rot]!;
    const y = floats[Car.rot + 1]!;
    const z = floats[Car.rot + 2]!;
    const w = floats[Car.rot + 3]!;
    const nose = Math.atan2(-2 * (x * z + w * y), -(1 - 2 * (x * x + y * y)));
    const off = nose - Math.atan2(floats[Car.vel]!, floats[Car.vel + 2]!);
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  };

  let rivals = -1;
  /** On the road with so many others, from the grid where that is not so yet. */
  const among = (others: number, again = false): void => {
    if (again || rivals !== others) desk.race(others, EASY);
    rivals = others;
  };
  const alone = (): void => among(0);
  /** The course is not a lap: near its end one goes on at its beginning. */
  const home = (): void => {
    if (floats[Car.s]! < length - END) return;
    if (rivals === 0) desk.put(60, Math.min(QUICK, speed()));
    else among(rivals, true);
  };

  let left = 0;
  let right = 0;
  let fast = false;
  let before = 0;
  const drift = during(0.5);
  const boost = during(1);

  const steps: CoachStep[] = [
    {
      title: "Drive",
      say: {
        keys: "The streets are closed for you. Hold {go} until you do 100.",
        pad: "The streets are closed for you. Hold {go} until you do 100.",
        touch: "The streets are closed for you, and the car goes by itself. Let it run up to 100.",
      },
      hint: "Against a wall? {reset} puts you back on the road.",
      begin: () => among(0, true),
      done: () => (hands.y > 0.5 ? speed() / QUICK : 0),
    },
    {
      title: "Steer",
      say: {
        keys: "Steer with {left} and {right}, to both sides. The faster you go, the slower the wheel turns.",
        pad: "Steer with the {left}, to both sides.",
        touch: "Drag your left thumb to both sides.",
      },
      begin() {
        alone();
        left = right = 0;
      },
      done(dt) {
        if (speed() > 5) {
          if (hands.x < -0.2) left = Math.min(0.4, left + dt);
          if (hands.x > 0.2) right = Math.min(0.4, right + dt);
        }
        return (left + right) / 0.8;
      },
    },
    {
      title: "Brake",
      say: "A corner of ninety degrees takes about 50. Get up to speed, then hold {brake} until you are that slow.",
      begin() {
        alone();
        fast = false;
      },
      done() {
        const v = speed();
        fast ||= v > 22;
        if (fast) return hands.y < -0.3 && v < 14 ? 1 : 0.5;
        return v / 44;
      },
    },
    {
      title: "Drift",
      say: {
        keys: "At speed steer in and tap {drift}: the tail comes round. Stay on {go} and steer against it to catch the slide.",
        pad: "At speed steer in and tap {drift}: the tail comes round. Stay on {go} and steer against it to catch the slide.",
        touch:
          "At speed steer in and tap {drift}: the tail comes round. Steer against it to catch the slide.",
      },
      hint: "Hold it a little longer, with full lock, in a wide street. {reset} if it went wrong.",
      begin: alone,
      done: (dt) => drift(dt, slide() > 0.2 && speed() > 8),
    },
    {
      title: "Green",
      say: "Now what this is about. The round lamp shows the next traffic light. Pass it while it is green, and it charges your boost.",
      hint: "\u201cToo early\u201d: slow down. \u201cToo late\u201d: faster, or wait for the next green.",
      begin() {
        alone();
        before = words[Word.greens]!;
      },
      done: () => words[Word.greens]! > before,
    },
    {
      title: "Boost",
      say: "Hold {boost} on a straight. The four bars at your speed show what is left; a green light fills one.",
      hint: "Empty? Pass a green light first.",
      begin: alone,
      done: (dt) => boost(dt, (hands.buttons & Button.boost) !== 0 && floats[Car.flow]! > 0.02),
    },
    {
      title: "The wave",
      say: "The lights turn green one after the other, as fast as a good driver goes. Catch three in a row: keep the speed at which it says \u201cOn the wave\u201d.",
      hint: "At red others cross the street, so look out. A boost at the wrong time brings you there too early.",
      begin() {
        alone();
        before = words[Word.greens]!;
      },
      // Those from before this step do not count.
      done: () => Math.min(words[Word.chain]!, words[Word.greens]! - before) / 3,
    },
    {
      title: "Race",
      say: "Five others, and you start last. Pass two of them. Right behind a car there is less wind: pull out late, and {boost} by.",
      begin: () => among(CARS - 1, true),
      done: () =>
        words[Word.phase] === Phase.race && floats[Own.time]! > 1
          ? (CARS - 1 - placeOf(words[Word.carsAt]!)) / 2
          : 0,
    },
  ];
  return steps.map((step) => ({
    ...step,
    done(dt) {
      home();
      return step.done(dt);
    },
  }));
}

const TOLD =
  "After a race you can copy a link to your drive: whoever opens it races your ghost. Ten cities wait in the menu.";

export function createLesson(
  root: HTMLElement,
  deps: LessonDeps & { keys: ReadonlySet<string> },
  on: { play(): void; leave(): void },
): Coach {
  const caps: Record<string, Cap> = {};
  for (const key of Object.keys(KEYS) as Key[])
    caps[key] = { ...cap(key), down: () => KEYS[key].some((code) => deps.keys.has(code)) };
  return createCoach(root, {
    game: "greenwave",
    caps,
    steps: lessonSteps(deps),
    end: { keys: `${TOLD} {pause} pauses, ? shows all keys.`, touch: TOLD },
    play: { text: "Race", run: on.play },
    leave: on.leave,
  });
}
