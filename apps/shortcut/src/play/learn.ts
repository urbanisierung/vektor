/** The lesson, in a garden of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, during, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import { Mode } from "../core/beast";
import { World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "shortcut";

type Name = "ride" | "lift" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  ride: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  lift: { keys: "Space", pad: "A", touch: "Blades up" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On the mower",
    rows: [
      { ...CAPS.ride, keys: keyLabels([KEYS.up, KEYS.left, KEYS.down, KEYS.right].map((k) => k[0])), what: "Ride, or with the arrows. Press before the corner, and it turns by itself" }, // prettier-ignore
      { ...CAPS.lift, keys: ["Space", "Shift"], what: "Hold: blades up. In long grass you vanish: nobody sees, hears or smells you" }, // prettier-ignore
    ],
  },
  {
    title: "Two at one screen",
    rows: [
      { keys: ["W", "A", "S", "D", "Space"], pad: "Pad 1", what: "The first" },
      { keys: ["↑", "←", "↓", "→", "Enter"], pad: "Pad 2", what: "The second" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.pause, what: "A break" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

const GREEN = `
###################
#@ . . . . . . . .#
# - --- - --- - - #
#. .|. . . .|. . .#
# - - --- - - --- #
#. . . .|. . . . .#
# --- - - --- - - #
#. . . . . . .|. .#
###################`;
const FOX = `
###################
#. . . .|. . . . .#
# --- - - --- --- #
#. .|. . . . .|. .#
# - - --- --- - - #
#. . . . S . . . .#
# - --- - --- - - #
#@ . . . . . .|. f#
###################`;

/** `fox`: with it and the whetstone; else alone. */
export const lessonWorld = (fox: boolean): World =>
  new World({ maze: fox ? FOX : GREEN, goal: { kind: "mow" }, seed: 5, pace: 0.8 });
export interface Stage {
  readonly world: World;
  /** Goes on in another world. */
  set(world: World): void;
}
export function lessonSteps(stage: Stage): CoachStep[] {
  let [sum, x, y, before] = [0, 0, 0, 0];
  const waits = during(1.5);
  const place = (fox: boolean): void => {
    const { world } = stage;
    const has = world.beasts.length > 0;
    if (has !== fox || world.phase === "won" || world.phase === "lost" || world.done > 0.7) stage.set(lessonWorld(fox)); // prettier-ignore
    const m = stage.world.mowers[0]!;
    sum = 0;
    ({ x, y } = m);
    before = m.turned;
  };
  /** Cells ridden since the last frame. */
  const way = (): number => {
    const m = stage.world.mowers[0]!;
    const d = Math.abs(m.x - x) + Math.abs(m.y - y);
    ({ x, y } = m);
    return d;
  };
  return [
    {
      title: "Ride",
      say: "Ride along the hedge with {ride}. The grass falls by itself.",
      begin: () => place(false),
      done: () => (sum += way()) / 3,
    },
    {
      title: "Corners",
      say: "Press the next direction a little before the corner: the mower takes it by itself. Three corners, please.",
      hint: "Hold the new direction already while you ride towards the gap in the hedge.",
      begin: () => place(false),
      done() {
        const { turned } = stage.world.mowers[0]!;
        if (turned > before) sum++;
        before = turned;
        return sum / 3;
      },
    },
    {
      title: "Short is quick",
      say: "Ride back over what you have mown. Short grass is nearly twice as fast, for you and for whoever hunts you.",
      begin: () => place(false),
      done() {
        const m = stage.world.mowers[0]!;
        const d = way();
        if (m.dir >= 0 && !m.mowing && !stage.world.long[m.next]) sum += d;
        return sum / 5;
      },
    },
    {
      title: "Blades up",
      say: "Hold {lift} in long grass: you vanish. The lamp goes out, the grass stays standing, and nobody sees, hears or smells you.",
      begin: () => place(false),
      done() {
        const m = stage.world.mowers[0]!;
        const d = way();
        if (m.up && m.dir >= 0 && stage.world.long[m.at]) sum += d;
        return sum / 2.5;
      },
    },
    {
      title: "The fox",
      say: "It follows your fresh track. Ride a little, then vanish before it is right behind you: hold {lift} in long grass until it has lost you.",
      hint: "Too close, and it sees where you dive in. Get a few steps ahead first. You may stand still, too, but not so long that the engine coughs.",
      begin: () => place(true),
      done(dt) {
        const { world } = stage;
        const m = world.mowers[0]!;
        const d = way();
        if (m.up && m.dir >= 0 && world.long[m.at]) sum += d;
        return waits(dt, sum > 0.5 && m.deep && world.beasts[0]!.mode !== Mode.hunt);
      },
    },
    {
      title: "The whetstone",
      say: "The golden ring is a whetstone. Ride over it, and your blades are sharp for nine seconds.",
      begin: () => place(true),
      done: () => stage.world.mowers[0]!.sharp > 0,
    },
    {
      title: "Turn around",
      say: "Now you hunt. Ride into the fox while the blades glow, and it is a ball of box until it has grown out again.",
      hint: "Too late? The stone works again after a while. Ride past it when the fox is close behind you.",
      begin() {
        place(true);
        before = stage.world.clips;
      },
      done: () => stage.world.clips > before,
    },
  ];
}

export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach =>
  // prettier-ignore
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      ride: { ...CAPS.ride, down: () => stage.world.mowers[0]!.input.x !== 0 || stage.world.mowers[0]!.input.y !== 0 }, // prettier-ignore
      lift: { ...CAPS.lift, down: () => stage.world.mowers[0]!.input.button },
    },
    end: "The more you mow, the faster the maze, and the fewer places to hide. Which grass you leave for last is up to you.",
    play: { text: "To the first garden", run: acts.play },
    leave: acts.leave,
  });
