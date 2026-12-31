/** The lesson: one verger in an empty yard, under the real rules. And what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, during, type KeyGroup, keyLabels } from "@vektor/shell"; // prettier-ignore
import type { Foe } from "../core/foe";
import { mostDraughts, mostLife, freshProgress } from "../core/progress";
import type { Voice } from "../core/tuning";
import { Button, type Happening, type Setup, type World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "knell";

type Name =
  | "walk"
  | "look"
  | "run"
  | "dodge"
  | "light"
  | "heavy"
  | "tap"
  | "drink"
  | "lock"
  | "use"
  | "tones"
  | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  look: { keys: "Mouse", pad: "Right stick", touch: "Right thumb" },
  run: { keys: "Shift", pad: "B, held", touch: "Stick at the rim" },
  dodge: { keys: "Space", pad: "B", touch: "Dodge" },
  light: { keys: ["Left click", "J"], pad: "RB", touch: "Strike" },
  heavy: { keys: ["Right click", "K"], pad: "RT", touch: "Heavy" },
  tap: { keys: ["E", "L"], pad: "LB", touch: "Still" },
  drink: { keys: "R", pad: "X", touch: "Draught" },
  lock: { keys: "Tab", pad: "R3", touch: "Hold" },
  use: { keys: "F", pad: "A", touch: "Tap its button" },
  tones: { keys: ["Q", "C"], pad: ["LT", "Y"], touch: "Tap its name" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On foot",
    rows: [
      {
        ...CAPS.walk,
        keys: keyLabels([KEYS.up, KEYS.left, KEYS.down, KEYS.right].map((k) => k[0])),
        what: "Walk",
      },
      { ...CAPS.look, keys: ["Mouse", "Arrows"], what: "Look around" },
      { ...CAPS.run, what: "Run. It costs breath when foes are near" },
      { ...CAPS.use, keys: ["F", "Enter"], what: "Open, read, ring, rest, talk" },
    ],
  },
  {
    title: "The hammer",
    rows: [
      { ...CAPS.light, what: "Strike. Three in a row, the third is heavier" },
      { ...CAPS.heavy, what: "Heavy blow. Hold it to gather strength" },
      { ...CAPS.tap, what: "Tap a bell on its toll, and it is still" },
      { ...CAPS.dodge, what: "Dodge. At its beginning nothing touches you" },
      { ...CAPS.lock, what: "Hold a foe in view, or let go" },
      { keys: ["X", "Wheel"], pad: "Flick the right stick", what: "Hold the next one" },
    ],
  },
  {
    title: "What you carry",
    rows: [
      { ...CAPS.drink, what: "Draught: half your life back" },
      { ...CAPS.tones, what: "The two tones of your own bell. Stilled tolls pay for them" },
      { ...CAPS.pause, what: "Pause" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

export const lessonSetup = (voice: Voice): Setup => ({
  mode: "lesson",
  seed: 11,
  progress: freshProgress(voice),
  posts: [{ kind: "verger", x: -3.5, z: -81, yaw: 0 }],
  start: [-3.5, -70, Math.PI],
});

export interface Stage {
  readonly world: World;
  /** Which way the view goes, radians. */
  readonly view: number;
  /** Begins the yard anew. */
  anew(): void;
}
export interface Lesson {
  steps: CoachStep[];
  /** Everything that happens has to come by here. */
  hear(e: Happening): void;
}
export function lessonSteps(stage: Stage): Lesson {
  let sum = 0;
  let [x, z, view] = [0, 0, 0];
  let passed = 0;
  let count = 0;
  let step = 0;
  /** The verger, as good as new and willing to strike or not. */
  const verger = (strikes: boolean): Foe => {
    if (!stage.world.foes[0]?.up) stage.anew();
    const { world } = stage;
    const f = world.foes[0]!;
    f.life = f.most = 1e6;
    if (strikes) {
      if (f.doing === "sleep") world.stir(f);
      if (f.cool > 200) f.cool = 40;
    } else if (f.doing !== "sleep") {
      f.cool = 1e9;
      if (f.doing === "wind") {
        f.doing = "come";
        f.blow = -1;
      }
    }
    world.life = mostLife(world.p);
    count = passed = 0;
    return f;
  };
  const hears: Partial<Record<Happening["what"], () => void>> = {
    hit: () => step === 2 && count++,
    knell: () => {
      if (step === 6) count++;
      if (step === 2) count++;
    },
    slip: () => step === 4 && passed++,
    still: () => step === 5 && count++,
    hurt: () => step === 4 && (passed = Math.max(0, passed - 1)),
  };
  const calm = during(0.4);
  const steps: CoachStep[] = [
    {
      title: "Walk",
      say: "Walk with {walk}, and run with {run}.",
      begin() {
        verger(false);
        sum = 0;
        ({ x, z } = stage.world);
      },
      done() {
        const { world } = stage;
        const far = Math.hypot(world.x - x, world.z - z);
        if (far < 2) sum += far;
        ({ x, z } = world);
        return sum / 8;
      },
    },
    {
      title: "Look",
      say: "Look around with {look}. Press {lock} near a foe to hold it in view, and again to let go.",
      begin() {
        verger(false);
        sum = 0;
        ({ view } = stage);
      },
      done() {
        const by = Math.abs(stage.view - view);
        ({ view } = stage);
        if (by < 1) sum += by;
        return stage.world.lock ? 1 : sum / 2.4;
      },
    },
    {
      title: "Strike",
      say: "Go up to the verger and strike with {light}. A blow, once begun, is carried through.",
      hint: "Each blow costs breath, the pale bar. Stand calm for a moment and it is back.",
      begin: () => void verger(false),
      done: () => count / 4,
    },
    {
      title: "The heavy one",
      say: "Hold {heavy}, wait, and let go. The longer you gather, the heavier it falls.",
      begin() {
        verger(false);
        sum = 0;
      },
      done() {
        const { world } = stage;
        if (world.act === "swing" && world.move === "heavy") {
          sum = Math.max(sum, world.charge);
          return world.t >= world.swing.wind && sum > 0.45;
        }
        sum = 0;
        return 0;
      },
    },
    {
      title: "Dodge",
      say: "Its bell counts, and on the last stroke the crook comes. Press {dodge} with a direction just before that, twice.",
      hint: "Watch the ring of light. It closes on the bell, and when it gets there, the blow falls.",
      begin: () => void verger(true),
      done: () => passed / 2,
    },
    {
      title: "Still it",
      say: "Now stay. When the ring has almost closed, tap the bell with {tap}. On its toll a bell can be stilled, and the blow never comes.",
      hint: "One, two, and tap on three. If you are early, wait a little longer: tapping again and again makes the ear dull.",
      begin: () => void verger(true),
      done: () => count / 2,
    },
    {
      title: "The knell",
      say: "A stilled verger is hushed: it sways, and its ring is gone. Give it one heavy blow, {heavy}, before it wakes.",
      hint: "Still it first with {tap}, then strike at once. Great bells have to be stilled more than once.",
      begin: () => void verger(true),
      done: () => count >= 1,
    },
    {
      title: "A draught",
      say: "That will have left marks. Step back and drink with {drink}: half your life is back. You carry three, and a rest at a cradle fills them.",
      begin() {
        const f = verger(false);
        const { world } = stage;
        world.life = Math.min(world.life, mostLife(world.p) * 0.4);
        world.draughts = mostDraughts(world.p);
        f.cool = 1e9;
      },
      done: (dt) => calm(dt, stage.world.draughts < mostDraughts(stage.world.p)),
    },
  ];
  steps.forEach((s, i) => {
    const { begin } = s;
    s.begin = () => {
      step = i;
      begin?.();
    };
  });
  return { steps, hear: (e) => hears[e.what]?.() };
}

export function createLesson(
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): { coach: Coach; hear(e: Happening): void } {
  const lesson = lessonSteps(stage);
  const down = (bit: number) => (): boolean => (stage.world.input.buttons & bit) !== 0;
  const coach = createCoach(root, {
    game: GAME,
    steps: lesson.steps,
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => stage.world.input.x !== 0 || stage.world.input.z !== 0 },
      run: { ...CAPS.run, down: down(Button.run) },
      dodge: { ...CAPS.dodge, down: down(Button.dodge) },
      light: { ...CAPS.light, down: down(Button.light) },
      heavy: { ...CAPS.heavy, down: down(Button.heavy) },
      tap: { ...CAPS.tap, down: down(Button.tap) },
      drink: { ...CAPS.drink, down: down(Button.drink) },
      lock: { ...CAPS.lock, down: down(Button.lock) },
    },
    end: "Every foe down there counts in its own way, and tells you when. A broken ring cannot be stilled: be somewhere else. The cradles are where you rest, and where bronze becomes whatever you need.",
    play: { text: "Go down", run: acts.play },
    leave: acts.leave,
  });
  return { coach, hear: lesson.hear };
}
