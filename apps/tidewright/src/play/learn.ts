/** The lesson, on an island of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import { B } from "../core/blocks";
import { cellOf, ring, xOf, zOf } from "../core/grid";
import { CREST, closed, type Lesson } from "../core/lesson";
import { DAY } from "../core/tide";
import type { Belt } from "./hud";
import { KEYS } from "./hands";
import { GAME } from "./menu";

type Name =
  | "walk"
  | "look"
  | "run"
  | "jump"
  | "dig"
  | "use"
  | "pack"
  | "belt"
  | "almanac"
  | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  look: { keys: ["Mouse"], pad: "Right stick", touch: "Drag on the right" },
  run: { keys: "Shift", pad: "B", touch: "Push the stick further" },
  jump: { keys: "Space", pad: "A", touch: "Jump" },
  dig: { keys: "Left button", pad: "RT", touch: "Dig" },
  use: { keys: "Right button", pad: "LT", touch: "Use" },
  pack: { keys: "E", pad: "Y", touch: "Pack" },
  belt: { keys: ["1", "…", "8", "Wheel"], pad: ["LB", "RB"], touch: "Tap the belt" },
  almanac: { keys: "M", pad: "Select", touch: "Tap the curve" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "Your feet",
    rows: [
      { ...CAPS.walk, keys: keyLabels([KEYS.ahead, KEYS.left, KEYS.back, KEYS.right].map((k) => k[0])), what: "Walk and swim" }, // prettier-ignore
      { ...CAPS.look, keys: ["Mouse", "Arrows"], what: "Look around" },
      { ...CAPS.run, what: "Run" },
      { ...CAPS.jump, what: "Jump. In the water: up" },
    ],
  },
  {
    title: "Your hands",
    rows: [
      { ...CAPS.dig, keys: ["Left button", "J"], what: "Hold: dig, fell trees. At night: strike" },
      { ...CAPS.use, keys: ["Right button", "K"], what: "Take, place, open, light, give, sleep" },
      { ...CAPS.belt, what: "What you hold" },
      { ...CAPS.pack, keys: ["E", "Tab"], what: "Your pack: make things" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.almanac, what: "The almanac: what the sea will do" },
      { ...CAPS.pause, what: "The sea waits" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

export interface Stage {
  readonly lesson: Lesson;
  readonly belt: Belt;
  /** The almanac has been looked at since this was set to false. */
  almanac: boolean;
  /** The pack has been open since this was set to false. */
  pack: boolean;
  /** The player stands somewhere else now. */
  moved(): void;
  /** Puts something into the belt's first places. */
  carry(...items: Belt["items"][number][]): void;
}
/** Steps that the clock skips in every frame while the sea is awaited. */
const HURRY = 9;

export function lessonSteps(stage: Stage): CoachStep[] {
  let sum = 0;
  let [x, z, yaw] = [0, 0, 0];
  const { world } = stage.lesson;
  const early = (): void => {
    // The clock of the lesson stands until it matters.
    world.hour = Math.min(world.hour, Math.round(DAY * 0.36));
  };
  const count = (): number => {
    let n = 0;
    for (const v of world.bag.values()) n += v;
    return n;
  };
  let had = 0;
  return [
    {
      title: "Walk",
      say: "Walk with {walk}, and look around with {look}.",
      begin() {
        sum = 0;
        ({ x, z } = world);
        ({ yaw } = world.input);
      },
      done() {
        early();
        sum += Math.hypot(world.x - x, world.z - z) + Math.abs(world.input.yaw - yaw);
        ({ x, z } = world);
        ({ yaw } = world.input);
        return sum / 4;
      },
    },
    {
      title: "Dig",
      say: "Look at the ground and hold {dig}. Dig out four pieces: they go into your pack.",
      hint: "The six-sided line shows what you have in front of you.",
      begin() {
        had = count();
      },
      done() {
        early();
        return (count() - had) / 4;
      },
    },
    {
      title: "Make something",
      say: "Here are clay and reed. Open your pack with {pack} and make a dike from them.",
      hint: "Everything you can make right now stands at the top of the list.",
      begin() {
        world.give("clay", Math.max(0, 6 - world.count("clay")));
        world.give("reed", Math.max(0, 3 - world.count("reed")));
        had = world.count("dike");
      },
      done() {
        early();
        return world.count("dike") > had;
      },
    },
    {
      title: "Close the gap",
      say: "The dike around you has a gap. Take the dike pieces from your belt with {belt}, look at the ground in the gap and press {use}. Make it as high as the rest.",
      hint: "Look at the top of a piece to put the next one on it. The gap is two fields wide and three pieces high.",
      begin() {
        world.give("dike", Math.max(0, 14 - world.count("dike")));
        stage.carry("dike");
      },
      done() {
        early();
        if (closed(stage.lesson)) return true;
        let n = 0;
        for (const c of stage.lesson.gap) n += Math.max(0, Math.min(CREST, world.topOf(c)) - (CREST - 3)); // prettier-ignore
        return Math.min(0.95, n / 6);
      },
    },
    {
      title: "The curve",
      say: "The curve at the top right is the sea today, and the dot is now. The line is the ground you stand on: red means wet tonight. Open the almanac with {almanac}.",
      begin() {
        stage.almanac = false;
      },
      done() {
        early();
        return stage.almanac;
      },
    },
    {
      title: "High water",
      say: "Now the sea comes. Stay behind your dike and watch the water rise outside.",
      hint: "Should it come in, close the hole: the water stays only where it can flow from the sea.",
      begin() {
        // Whoever comes here without having closed it gets the dike as a gift.
        if (!closed(stage.lesson)) for (const c of stage.lesson.gap) for (let y = world.topOf(c); y < CREST; y++) world.set(cellOf(c, y), B.dike); // prettier-ignore
        // And whoever is still outside is taken in.
        const { middle, gap } = stage.lesson;
        if (Math.hypot(world.x - xOf(middle), world.z - zOf(middle)) > 2.3) {
          world.stand(ring(middle, 1)[0]!);
          world.input.yaw = Math.atan2(world.x - xOf(gap[0]!), world.z - zOf(gap[0]!));
          stage.moved();
        }
        world.hour = Math.round(DAY * 0.62);
        world.water.settle(world.seaLevel());
      },
      done() {
        if (world.part < 0.8) world.hour += HURRY;
        return Math.min(1, Math.max(0, (world.part - 0.62) / 0.2));
      },
    },
    {
      title: "Dry",
      say: "Out there it is deep, and in here it is dry. What stays dry until dawn, though the sea would have it, is yours. {jump} up and have a look over the dike.",
      begin() {
        sum = 0;
      },
      done() {
        world.hour = Math.min(world.hour, Math.round(DAY * 0.85));
        if (world.input.jump) sum = 1;
        return sum;
      },
    },
  ];
}

export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach => {
  // prettier-ignore
  const { input } = stage.lesson.world;
  return createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => input.x !== 0 || input.y !== 0 },
      dig: { ...CAPS.dig, down: () => input.dig },
      use: { ...CAPS.use, down: () => input.use },
      jump: { ...CAPS.jump, down: () => input.jump },
    },
    end: "On your own island the sea comes higher every few nights. The old tower wants its bell back, and the almanac says what each ebb lays bare.",
    play: { text: "To your island", run: acts.play },
    leave: acts.leave,
  });
};
