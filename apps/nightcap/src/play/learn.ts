/** The lesson, in a night of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, type KeyGroup } from "@vektor/shell";
import { build } from "../core/build";
import type { Level } from "../core/level";
import type { NightSim } from "../core/sim";
import type { Desk } from "./desk";

export const GAME = "nightcap";

type Name = "jump" | "give" | "dream" | "take" | "plan" | "wind" | "fast" | "slow" | "zoom" | "again" | "pause"; // prettier-ignore
const CAPS: Readonly<Record<Name, Cap>> = {
  jump: { keys: ["←", "→"], pad: "Stick", touch: "Tap" },
  give: { keys: "Space", pad: "A", touch: "Tap" },
  dream: { keys: ["Q", "E"], pad: ["LB", "RB"], touch: "Tap" },
  take: { keys: "X", pad: "X", touch: "✕" },
  plan: { keys: "T", pad: "Y", touch: "Hourglass" },
  wind: { keys: "Z", pad: "LT", touch: "Round arrow" },
  fast: { keys: "F", pad: "RT", touch: "Double arrow" },
  slow: { keys: "V", pad: "B", touch: "Barred arrow" },
  zoom: { keys: ["+", "−", "0"], pad: "Right stick", touch: "Two fingers" },
  again: { keys: "R" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "Sleepers and dreams",
    rows: [
      { ...CAPS.jump, what: "From sleeper to sleeper. With the mouse, just point" },
      { ...CAPS.dream, keys: ["1 to 9", "Q", "E"], what: "Choose a dream" },
      { ...CAPS.give, keys: ["Space", "Click"], what: "Give it" },
      { ...CAPS.take, keys: ["X", "Right click"], what: "Call it back. It is used up, but they are free" }, // prettier-ignore
    ],
  },
  {
    title: "Time",
    rows: [
      { ...CAPS.wind, what: "Hold: the night runs backwards. Or drag the moon on its track" },
      { ...CAPS.plan, what: "Time stands still. You can still look and give" },
      { ...CAPS.fast, what: "Fast, twice for very fast" },
      { ...CAPS.slow, what: "Slow" },
      { ...CAPS.again, what: "From the beginning" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.zoom, keys: ["+", "−", "0", "Wheel"], what: "Nearer, further, the whole town" },
      { keys: "G", what: "Good night: end it when enough are home" },
      { ...CAPS.pause, what: "Menu" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

export const LESSON: Level = build(
  {
    id: "lesson",
    name: "A first walk",
    says: "A mole digs through snow.",
    stock: { mole: 5 },
    need: 5,
    par: 1,
    draw(t) {
      t.house(0, 30, 20, { roof: "flat", style: "timber", hue: 2 })
        .wall(30, 0, 98, 12)
        .poly(1, [
          [66, 12],
          [86, 12],
          [84, 26],
          [76, 30],
          [69, 26],
        ]) // prettier-ignore
        .house(118, 10, 26, { roof: "flat", style: "plaster", hue: 1 })
        .door(36, 12, 1, 8, 50, 1)
        .bed(108, 12);
    },
    plan: ["mole any r50"],
  },
  0,
);
/** Steps of it that have gone by when the lesson begins: the first ones are on their way. */
const BEFORE = 150;

export interface Stage {
  readonly sim: NightSim;
  readonly desk: Desk;
  /** How often one went from one sleeper to another, and how often a dream has passed on. */
  jumps: number;
  passes: number;
  set(level: Level): void;
}
export function lessonSteps(stage: Stage): CoachStep[] {
  let [from, sum, at] = [0, 0, 0];
  const world = (): NightSim["night"]["world"] => stage.sim.night.world;
  /** Makes sure that there is a night of the lesson in which that much can still be done. */
  const night = (stock: number, most = 0): void => {
    const { level, home } = world();
    if (level === LESSON && !world().over && world().stock(4) >= stock && home <= most) return;
    stage.set(LESSON);
    for (let i = 0; i < BEFORE; i++) stage.sim.night.step();
    world().eventCount = 0;
    stage.desk.update(0);
  };
  const given = (): boolean => stage.sim.night.deeds.some((d) => d.dream > 0);
  return [
    {
      title: "Sleepwalkers",
      say: {
        keys: "They walk on whatever happens, and turn round at walls. One of them has your eye: go to another with {jump}, or point with the mouse.",
        pad: "They walk on whatever happens, and turn round at walls. One of them has your eye: go to another with {jump}.",
        touch: "They walk on whatever happens, and turn round at walls. {jump} on one of them.",
      },
      begin() {
        night(5);
        from = stage.jumps;
      },
      done: () => stage.jumps > from,
    },
    {
      title: "A dream",
      say: {
        keys: "Snow is in the way. Give somebody the dream of the mole: {give}, or a click.",
        pad: "Snow is in the way. Give somebody the dream of the mole: {give}.",
        touch:
          "Snow is in the way, and the mole digs. {give} somebody again to give them that dream.",
      },
      begin() {
        night(4);
        at = stage.sim.night.world.used;
      },
      done: () => world().used > at || (at === 0 && given()),
    },
    {
      title: "Like a yawn",
      say: "A dream does not stay. When its dreamer bumps into somebody, it passes on to them, and nobody has the same dream twice. Watch the picture over the heads.",
      hint: "They bump when they meet face to face, on the way back from a wall.",
      begin() {
        night(3);
        stage.desk.plan = false;
        from = stage.passes;
        // Somebody has to have one, also when the step before was skipped.
        if (!dreaming()) stage.desk.give();
      },
      done() {
        if (world().over) night(9);
        // The mole may have found the snow before anybody met it.
        if (!dreaming() && world().stock(4) > 0) stage.desk.give();
        return stage.passes > from;
      },
    },
    {
      title: "Back in the night",
      say: "Nothing is lost for good. Hold {wind}, and the night runs backwards. The moon above shows where you are in it.",
      hint: "You can also drag the moon back on its track.",
      begin() {
        night(1, 8);
        sum = 0;
        at = world().tick;
      },
      done() {
        const { tick } = world();
        if (tick < at) sum += at - tick;
        at = tick;
        return sum / 150;
      },
    },
    {
      title: "Time to think",
      say: "{plan} stops time. You can look round and give dreams while it stands still. The same again, and it goes on.",
      begin() {
        night(1, 8);
        stage.desk.plan = false;
      },
      done: () => stage.desk.plan,
    },
    {
      title: "To bed",
      say: "Now bring five of them home. {plan} lets time go on, {fast} lets it run.",
      hint: "Whoever has the mole digs as soon as the snow is in front of them. The others follow through the tunnel.",
      begin() {
        night(1, 4);
      },
      done() {
        const w = world();
        // Too few are left, or no mole is: once more.
        if (w.over && !w.won) night(9);
        return w.home / w.level.need;
      },
    },
  ];
  function dreaming(): boolean {
    const w = world();
    for (let i = 0; i < w.count; i++) if (w.active(i) && w.get(i, 4) > 0) return true;
    return false;
  }
}

export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach =>
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: CAPS,
    end: "There are nine dreams in this town. Noise wakes people, and whoever wakes shouts. Otherwise: good night.",
    play: { text: "Begin", run: acts.play },
    leave: acts.leave,
  });
