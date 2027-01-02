/** "Learn to play": nine steps on the road that watch what the driver does, and what the page of keys says. docs/plan/learn.md */
import {
  Button,
  Car,
  type Desk,
  Flag,
  Help,
  lapOf,
  Own,
  OWN_AT,
  Phase,
  Pit,
  pitOf,
  placeOf,
  type Road,
  Word,
} from "@vektor/formula-wasm";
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
import { KEYS } from "../feel/controls";
import { prefs } from "../feel/prefs";

export type Key = keyof typeof KEYS;

const PAD: Partial<Record<Key, string>> = {
  go: "RT",
  brake: "LT",
  left: "Left stick",
  right: "Left stick",
  battery: "A",
  wings: "Y",
  up: "RB",
  down: "LB",
  back: "B",
  camera: "View",
  recover: "X",
  box: "D-pad up",
  brakesRear: "L3",
  brakesFront: "R3",
  page: "D-pad down",
  pause: "Start",
};
const TOUCH: Partial<Record<Key, string>> = {
  go: "Throttle",
  brake: "Brake",
  left: "Drag left",
  right: "Drag right",
  battery: "Battery",
  wings: "Wings",
  back: "Look back",
  camera: "Camera",
  recover: "Back onto the road",
  box: "Box",
  brakesRear: "\u2212 on the page of the car",
  brakesFront: "+ on the page of the car",
  page: "Tap the dials",
  pause: "II",
};
const cap = (key: Key): Cap => ({
  keys: keyLabels(KEYS[key]),
  pad: PAD[key],
  // The pedal is there only for those who asked for it.
  touch: key === "go" && prefs.autoThrottle ? undefined : TOUCH[key],
});

export interface Row extends KeyRow {
  key?: Key;
}
const row = (key: Key, what: string): Row => ({ key, what, ...cap(key) });
export function keyGroups(): { title: string; rows: Row[] }[] {
  return [
    {
      title: "Driving",
      rows: [
        row("go", "Accelerate"),
        row("brake", "Brake; standing, reverse"),
        row("left", "Steer left"),
        row("right", "Steer right"),
        row("wings", "Hold: wings open, faster on straights"),
        row("battery", "Hold: electric power; braking fills it"),
        row("up", "Gear up, once gears are off in the garage"),
        row("down", "Gear down, the same"),
      ],
    },
    {
      title: "In a race",
      rows: [
        row("box", "Pit stop at the end of this lap, or not after all"),
        row("page", "Page of the car: every tyre, brakes, fuel"),
        row("brakesRear", "More brake at the rear: turns in, may step out"),
        row("brakesFront", "More brake at the front: steady, may lock"),
        row("recover", "Stuck? Puts you back, standing"),
      ],
    },
    {
      title: "Looking and stopping",
      rows: [
        row("camera", "Next camera"),
        row("back", "Hold: look back"),
        row("pause", "Pause and menu"),
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

export interface Bend {
  /** Metres from the start line: where the ideal line begins to brake, and where it is slowest. */
  from: number;
  slowest: number;
}

/** Metres between two looks at the ideal line. */
const STEP = 5;
/** Behind the slowest place a bend is over, metres. */
const EXIT = 60;

/** Those worth braking for. One that comes right after another is left out: it belongs to it. */
export function bendsOf(road: Pick<Road, "ideal" | "length">): Bend[] {
  const n = Math.floor(road.length / STEP);
  const ideal = road.ideal(Array.from({ length: n }, (_, i) => i * STEP));
  const speed = (i: number): number => ideal[(i % n) * 2 + 1]!;
  const out: Bend[] = [];
  let top = 0;
  for (let i = 1; i < n; i++) {
    if (speed(i) > speed(top)) top = i;
    // m/s: less is hardly braking.
    if (speed(i + 1) <= speed(i) || speed(i) > speed(top) - 20) continue;
    const last = out.at(-1);
    if (!last || top * STEP > last.slowest + EXIT)
      out.push({ from: top * STEP, slowest: i * STEP });
    top = i;
  }
  return out;
}

export interface LessonDeps {
  sim: Pick<Sim, "floats" | "words">;
  road: Pick<Road, "ideal" | "length">;
  desk: Pick<Desk, "box">;
  /** What the player asks for, before the car helps. */
  hands: Readonly<Controls>;
  session: {
    /** Alone on the road, rolling towards the start line. */
    alone(): void;
    /** On the last place of a grid of slow drivers. */
    among(): void;
    /** All help that the player has set, but for these bits of `Help`. */
    without(bits: number): void;
  };
}

/** m/s: a good 240 km/h. */
const FAST = 68;
/** m/s that have to go in one braking. */
const DROP = 20;

export function lessonSteps({ sim, road, desk, hands, session }: LessonDeps): CoachStep[] {
  const { floats, words } = sim;
  const own = (): number => words[Word.own]!;
  const phase = (): number => words[Word.phase]!;
  const word = (): number => words[Word.cars + own()]!;
  const pit = (): number => pitOf(words[Word.status + own()]!);
  const flagged = (bits: number): boolean => (words[Word.flags]! & bits) !== 0;
  // Alone, and in the race of the lesson, the player's car is the first.
  const speed = (): number => floats[Car.speed]!;
  const s = (): number => floats[Car.s]!;
  const bends = bendsOf(road);
  /** Metres from `a` on to `b`. */
  const way = (a: number, b: number): number =>
    (((b - a) % road.length) + road.length) % road.length;

  let wanted = -1;
  /** On the road alone; from the race, or for a new lap, from before the line. */
  const alone = (without = 0, again = false): void => {
    if (again || wanted !== Phase.trial) session.alone();
    wanted = Phase.trial;
    session.without(without);
  };
  const among = (): void => {
    session.among();
    wanted = Phase.race;
    session.without(0);
  };

  let left = 0;
  let right = 0;
  let top = 0;
  let bend = -1;
  let clean = false;
  const wings = during(1.5);
  const battery = during(1.5);

  return [
    {
      title: "Throttle",
      say: {
        keys: "Hold {go} until you do 240.",
        pad: "Hold {go} until you do 240.",
        touch: prefs.autoThrottle
          ? "Let it run up to 240: the car goes by itself until you brake."
          : "Hold {go} until you do 240.",
      },
      hint: "Off the road? {recover} puts you back.",
      begin: () => alone(0, true),
      done: () => (hands.y > 0.5 ? Math.max(0, speed() / FAST) : 0),
    },
    {
      title: "Steer",
      say: {
        keys: "Steer with {left} and {right}. The car looks for the best line by itself; your hands add to it.",
        pad: "Steer with the {left}, to both sides. The car looks for the best line by itself; your hands add to it.",
        touch:
          prefs.steerBy === "tilt"
            ? "Tilt the phone to both sides. The car looks for the best line by itself; your hands add to it."
            : "Drag your left thumb to both sides. The car looks for the best line by itself; your hands add to it.",
      },
      begin() {
        alone();
        left = right = 0;
      },
      done(dt) {
        if (speed() > 5) {
          if (hands.x < -0.2) left = Math.min(0.5, left + dt);
          if (hands.x > 0.2) right = Math.min(0.5, right + dt);
        }
        return left + right;
      },
    },
    {
      title: "Brake early",
      say: "The arrows on the road turn red before a bend. There, hold {brake} hard while the car still runs straight, and let go as it turns in.",
      hint: "It counts right before a bend, in one go, from high speed.",
      begin() {
        alone();
        top = 0;
      },
      done() {
        const near = bends.some((b) => way(b.from - 150, s()) < way(b.from - 150, b.slowest));
        // Back on the throttle, it begins anew; a foot that lifts for a moment does not.
        if (hands.y > 0.3 || !near) top = 0;
        else if (hands.y < -0.3) top = Math.max(top, speed());
        return top > 0 ? (top - speed()) / DROP : 0;
      },
    },
    {
      title: "One clean bend",
      say: "Slow in, fast out: start wide, touch the inside, run out wide. Take a whole bend without leaving the road. Kerbs are fair.",
      hint: "Ran wide? Brake sooner for the next one, until the arrows are green.",
      begin() {
        alone();
        bend = -1;
      },
      done() {
        if (bend < 0) {
          bend = bends.findIndex((b) => way(b.from, s()) < 30);
          clean = bend >= 0;
          return 0;
        }
        const { from, slowest } = bends[bend]!;
        const done = way(from, s()) / (slowest + EXIT - from);
        if (flagged(Flag.wide | Flag.wrong)) clean = false;
        if (done < 1 && clean) return done;
        if (done >= 1) bend = -1;
        return done >= 1 && clean;
      },
    },
    {
      title: "Wings",
      say: "Hold {wings} on a straight: the wings open and you get faster. Braking closes them.",
      hint: "Only at speed, and never into a bend: with open wings the car hardly turns.",
      begin: () => alone(Help.wings),
      done: (dt) => wings(dt, (hands.buttons & Button.wings) !== 0 && floats[Car.wings]! > 0.9),
    },
    {
      title: "Battery",
      say: "Hold {battery} on the throttle, best out of a slow bend: nearly twice the power. Braking fills the battery again.",
      hint: "Empty? Brake for a bend or two.",
      begin: () => alone(Help.battery),
      done: (dt) => battery(dt, (hands.buttons & Button.push) !== 0 && floats[Car.flow]! > 0.2),
    },
    {
      title: "A lap that counts",
      say: "Now a whole lap, from line to line. With all wheels off the road it does not count. Wings and battery work by themselves again.",
      hint: "This lap no longer counts? Drive on, the next one does.",
      begin: () => alone(0, true),
      done() {
        if (floats[OWN_AT + Own.best]! > 0) return true;
        return lapOf(word()) > 0 && !flagged(Flag.cut) ? s() / road.length : 0;
      },
    },
    {
      title: "The start",
      say: {
        keys: "Twenty cars, you are last. Five red lights come on. When they go out, hold {go} and pass somebody.",
        touch:
          "Twenty cars, you are last. Five red lights come on. When they go out, pass somebody.",
      },
      hint: "Close behind another car there is less wind: go past before the bend, on the inside.",
      begin: among,
      done: () => phase() === Phase.race && placeOf(word()) < words[Word.count]! - 1,
    },
    {
      title: "The pit stop",
      say: "Tyres wear out, and rain wants others. Press {box} to come in at the end of this lap. The car then drives to the crew by itself.",
      hint: "Which tyres you get is set in the pause menu.",
      begin() {
        if (wanted !== Phase.race || phase() === Phase.finished) among();
        desk.box(null);
      },
      done: () => pit() >= Pit.called,
    },
  ];
}

const TOLD =
  "In a weekend you qualify first, in a season it is about points. Everything that the car does for you can be switched off in the garage, and the car set up for every circuit.";

export function createLesson(
  root: HTMLElement,
  deps: LessonDeps & { keys: ReadonlySet<string> },
  on: { play(): void; leave(): void },
): Coach {
  const caps: Record<string, Cap> = {};
  for (const key of Object.keys(KEYS) as Key[])
    caps[key] = { ...cap(key), down: () => KEYS[key].some((code) => deps.keys.has(code)) };
  return createCoach(root, {
    game: "formula",
    caps,
    steps: lessonSteps(deps),
    end: { keys: `${TOLD} {pause} pauses, ? shows all keys.`, touch: TOLD },
    play: { text: "Race", run: on.play },
    leave: on.leave,
  });
}
