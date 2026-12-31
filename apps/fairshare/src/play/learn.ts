/** The lesson, in a room of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, type KeyGroup, keyLabels } from "@vektor/shell"; // prettier-ignore
import type { RoomData } from "../core/room";
import { Button, World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "fairshare";
export const LESSON: RoomData = {
  id: "lesson",
  name: "First Day",
  wing: 0,
  size: [16, 11, 18],
  start: { x: 8, z: 15.5 },
  things: [
    { id: "blue", kind: "parcel", s: 5, at: [3.5, 0, 9], tint: "blue", bolted: true },
    { id: "red", kind: "parcel", s: 1, at: [11, 0, 10], tint: "red" },
  ],
  plates: [{ id: "scale", at: [12, 0, 5], needs: 3 }],
  exit: { side: "n", at: 6, needs: ["scale"] },
  par: 2,
  solve: ["go 9 12", "pick red", "go 10.5 9", "put 12 0 5", "flow blue red 2", "until exit", "go 6 5", "exit"], // prettier-ignore
};
const [BLUE, RED] = [0, 1];

type Name =
  | "walk"
  | "look"
  | "jump"
  | "take"
  | "give"
  | "use"
  | "undo"
  | "reset"
  | "self"
  | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  look: { keys: ["Mouse", "Arrows"], pad: "Right stick", touch: "Right thumb" },
  jump: { keys: "Space", pad: "A", touch: "Jump" },
  take: { keys: ["Left click", "Q"], pad: "LT", touch: "Take" },
  give: { keys: ["Right click", "E"], pad: "RT", touch: "Give" },
  use: { keys: "C", pad: "X", touch: "Carry" },
  undo: { keys: "Z", pad: "B", touch: "Undo" },
  reset: { keys: "R", pad: "View", touch: "Pause" },
  self: { keys: ["F", "G"], pad: ["LB", "RB"], touch: ["From me", "To me"] },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "The glove",
    rows: [
      { ...CAPS.take, what: "Take from what you look at" },
      { ...CAPS.give, what: "Give it one measure. Hold to give more" },
      { ...CAPS.use, what: "Pick up and put down, up to half of your own size" },
      { ...CAPS.self, what: "Take from yourself, give to yourself, where you are on the sheet" },
    ],
  },
  {
    title: "Yourself",
    rows: [
      { ...CAPS.walk, keys: keyLabels([KEYS.up, KEYS.left, KEYS.down, KEYS.right].map((k) => k[0])), what: "Walk" }, // prettier-ignore
      { ...CAPS.look, what: "Look around" },
      { ...CAPS.jump, what: "Jump. The larger you are, the higher" },
    ],
  },
  {
    title: "Second thoughts",
    rows: [
      { ...CAPS.undo, what: "Take back the last thing you did, as often as you like" },
      { ...CAPS.reset, what: "The room as it was" },
      { ...CAPS.pause, what: "Pause, and read the slips again" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

export interface Stage {
  readonly world: World;
  /** Goes on in another world. */
  set(world: World): void;
}
/** The room as somebody finds it who comes to a step: what the steps before were for has happened. */
export function lessonWorld(step: number): World {
  const w = new World(LESSON);
  const turn = (n: number): void => {
    for (let i = 0; i < n; i++) w.step();
    w.eventCount = 0;
  };
  if (step >= 5) {
    // On the scale already.
    Object.assign(w.things[RED]!, { x: 12, y: 0.3, z: 5 });
    if (step >= 6) for (let i = 0; i < 2; i++) w.transfer(BLUE, RED);
  }
  if (step >= 2) w.hook = BLUE;
  turn(40);
  return w;
}
/** Red lies on the scale. */
const placed = (w: World): boolean =>
  w.held !== RED && Math.hypot(w.things[RED]!.x - 12, w.things[RED]!.z - 5) < 1.4 && w.things[RED]!.y < 1; // prettier-ignore
export function lessonSteps(stage: Stage): CoachStep[] {
  let [x, z, sum] = [0, 0, 0];
  /** Goes on here if the room is as the step needs it. */
  const from = (step: number, fits: (w: World) => boolean): void => {
    if (stage.world.done || stage.world.room !== LESSON || !fits(stage.world))
      stage.set(lessonWorld(step));
  };
  return [
    {
      title: "Walk",
      say: "Walk with {walk}, look around with {look}.",
      begin() {
        from(0, () => true);
        ({ x, z } = stage.world.me);
        sum = 0;
      },
      done() {
        const { me } = stage.world;
        sum += Math.hypot(me.x - x, me.z - z);
        ({ x, z } = me);
        return sum / 5;
      },
    },
    {
      title: "The first finger takes",
      say: "Look at the blue parcel and press {take}. The string holds on to it.",
      begin() {
        from(1, () => true);
        stage.world.hook = -1;
      },
      done: () => stage.world.hook === BLUE,
    },
    {
      title: "The second gives",
      say: "Now look at the red parcel and press {give}. One measure flows from blue to red. The sum on the sheet stays the same.",
      hint: "If the string is red, a wall is in between: stand where you see both.",
      begin() {
        from(2, (w) => w.size(BLUE) > 1 && w.size(RED) < 3);
        stage.world.hook = BLUE;
        sum = stage.world.size(RED);
      },
      done: () => stage.world.size(RED) > sum,
    },
    {
      title: "Second thoughts",
      say: "Press {undo}: that was not so. You can take back everything, always.",
      begin() {
        if (!stage.world.undoable || stage.world.done) {
          stage.set(lessonWorld(3));
          stage.world.transfer(BLUE, RED);
        }
        sum = stage.world.undos;
      },
      done: () => stage.world.undos > sum,
    },
    {
      title: "Carry",
      say: "Small things can be carried. Go to the red parcel, press {use}, look at the brass scale on the floor and press {use} again.",
      hint: "You can lift up to half of your own size: two. If it is larger, let it give first.",
      begin: () => from(4, (w) => w.size(RED) > 0 && w.size(RED) <= 2 && !placed(w)),
      done: () => (placed(stage.world) ? 1 : stage.world.held === RED ? 0.5 : 0),
    },
    {
      title: "Weight",
      say: "The scale wants three. Take from blue with {take} and give to red with {give} until the lamp over the door is green.",
      begin: () => from(5, (w) => placed(w) && !w.signals.get("scale")),
      done: () => stage.world.signals.get("scale") === true && placed(stage.world),
    },
    {
      title: "Next, please",
      say: "The shutter is up. Walk out.",
      begin: () => from(6, (w) => w.signals.get("scale") === true && placed(w)),
      done: () => stage.world.done,
    },
  ];
}
export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach => {
  // prettier-ignore
  const down = (bit: number) => (): boolean => (stage.world.input.buttons & bit) !== 0;
  return createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => stage.world.input.x !== 0 || stage.world.input.y !== 0 },
      take: { ...CAPS.take, down: down(Button.take) },
      give: { ...CAPS.give, down: down(Button.give) },
      use: { ...CAPS.use, down: down(Button.use) },
      undo: { ...CAPS.undo, down: down(Button.undo) },
    },
    end: "That is the whole job: what one gets, another gives. The rest is finding out what a size is good for.",
    play: { text: "Begin", run: acts.play },
    leave: acts.leave,
  });
};
