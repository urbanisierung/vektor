/** The lesson, in a night of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import { autoplay } from "../core/bot";
import { hourX, hourY } from "../core/chance";
import { LOOP } from "../core/tuning";
import { World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "secondhand";

type Name = "walk" | "dash" | "card" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  dash: { keys: "Space", pad: "A", touch: "Dash" },
  card: { keys: ["1", "2", "3"], pad: ["Stick", "A"], touch: "Tap" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On the clock",
    rows: [
      {
        ...CAPS.walk,
        keys: keyLabels([KEYS.up, KEYS.left, KEYS.down, KEYS.right].map((k) => k[0])),
        what: "Walk, or with the arrows. Weapons aim and work by themselves",
      },
      { ...CAPS.dash, keys: ["Space", "Shift"], what: "Dash. Nothing bites you while it lasts" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.card, what: "Take a card" },
      { ...CAPS.pause, what: "Time stands still" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

/** The lesson's night: `loop` 0 alone, 1 with a self that has already held the first loop. */
export function lessonWorld(loop: number): World {
  const world = new World({ seed: 12, hour: 1, keeper: "ines", weapons: ["needle", "bell", "lantern"] }); // prettier-ignore
  while (world.loop < loop || world.phase !== "loop") {
    if (world.phase === "arm") world.arm("needle");
    else autoplay(world, () => 0);
  }
  return world;
}

export interface Stage {
  readonly world: World;
  /** Goes on in another world. */
  set(world: World): void;
}
/** How far out one waits for them, and how near to that place is near enough. */
const POST = 5;
const NEAR = 2;

export function lessonSteps(stage: Stage): CoachStep[] {
  let sum = 0;
  let [x, y] = [0, 0];
  const waits = during(0.5);
  /** In the first loop, alone. */
  const alone = (still: boolean): void => {
    const { world } = stage;
    if (world.loop > 0 || world.phase !== "loop" || (still && world.tick > 0))
      stage.set(lessonWorld(0));
    stage.world.still = still;
  };
  /** Stands before the newest gate. */
  const there = (dt: number): number => {
    const { phase, living, parties, loop } = stage.world;
    if (phase !== "loop" || !living) return 0;
    const { hour } = parties[loop]!;
    const far = Math.hypot(living.x - hourX(hour) * POST, living.y - hourY(hour) * POST);
    return waits(dt, far < NEAR);
  };
  return [
    {
      title: "Walk",
      say: "Walk over the clock with {walk}.",
      begin() {
        alone(true);
        sum = 0;
        ({ x, y } = stage.world.living!);
      },
      done() {
        const { living } = stage.world;
        if (!living) return 0;
        sum += Math.hypot(living.x - x, living.y - y);
        ({ x, y } = living);
        return sum / 6;
      },
    },
    {
      title: "Dash",
      say: "Walk and press {dash}: a dash. Nothing can bite you while it lasts.",
      begin: () => alone(true),
      done: () => stage.world.dash > 0,
    },
    {
      title: "The next gate",
      say: "The short hand shows the gate where they come from. Walk out along it with {walk}. In the golden sun you are dazzled and hit much less.",
      hint: "Leave the sun in the middle and stop halfway to the number that the short hand points at.",
      begin: () => alone(true),
      done: there,
    },
    {
      title: "Moths",
      say: "They want the flame in the middle. Your needles aim by themselves: bring down three, and touch none.",
      hint: "Needles do not reach far. Go nearer, and step back when they come.",
      begin() {
        alone(false);
        sum = stage.world.fallen;
      },
      done: () => (stage.world.fallen - sum) / 3,
    },
    {
      title: "The long hand",
      say: "Walk to the long hand and let it go over you. It winds you up, and for a while you work twice as fast.",
      hint: "It turns once a loop, as on every clock. Wait just ahead of it.",
      begin() {
        // Whoever comes back to this step may be in the second loop: the hand turns there, too.
        if (stage.world.phase === "lost") alone(false);
        stage.world.still = false;
        sum = stage.world.living?.wound ?? 0;
      },
      done() {
        const { living } = stage.world;
        // Freshly wound up, not still from before.
        const fresh = (living?.wound ?? 0) > sum;
        sum = living?.wound ?? 0;
        return fresh;
      },
    },
    {
      title: "Half a minute",
      say: "Keep the flame alight until the long hand is back at XII.",
      begin() {
        stage.world.still = false;
      },
      done() {
        const { world } = stage;
        if (world.loop > 0 || (world.phase === "back" && world.flame > 0 && world.hearts > 0))
          return true;
        return world.phase === "loop" ? (world.tick / LOOP) * 0.99 : 0;
      },
    },
    {
      title: "Beside yourself",
      say: "The blue one is you, half a minute ago, and does all of it again. The first moths are its business. Go to the new gate that the short hand shows.",
      begin() {
        const { world } = stage;
        // Held just now, it goes on by itself, after the choice of a gear.
        if (world.loop === 0 && !(world.phase === "back" && world.flame > 0 && world.hearts > 0))
          stage.set(lessonWorld(1));
        stage.world.still = false;
      },
      done: (dt) => (stage.world.loop > 0 ? there(dt) : 0),
    },
  ];
}

export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach =>
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => stage.world.input.x !== 0 || stage.world.input.y !== 0 },
      dash: { ...CAPS.dash, down: () => stage.world.input.dash },
    },
    end: "Eight loops are a night, and in each you are one more. If you fall or the flame goes out, a spring turns time back, and that self stays to help.",
    play: { text: "Play tonight", run: acts.play },
    leave: acts.leave,
  });
