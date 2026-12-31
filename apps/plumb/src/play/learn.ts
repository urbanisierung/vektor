/** The lesson of Plumb, on the first island of the real world, and what its page of keys says. docs/plan/learn.md */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import type { World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "plumb";

type Name = "walk" | "act" | "back" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: keyLabels(["KeyA", "KeyD"]), pad: "Left stick", touch: "Left thumb" },
  act: { keys: "Space", pad: "A", touch: "Round button" },
  back: { keys: keyLabels(KEYS.back), pad: "Y", touch: "Arrow at the top" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};

export const keyGroups = (): KeyGroup[] => [
  {
    title: "Pim",
    rows: [
      {
        ...CAPS.walk,
        keys: keyLabels([...KEYS.left, ...KEYS.right]),
        what: "Walk. At an edge Pim hops if the next island is near enough",
      },
      {
        ...CAPS.act,
        keys: keyLabels(KEYS.act),
        what: "Lift, put down, throw at an edge, untie, light",
      },
      { ...CAPS.back, what: "Step back: everything stands as when Pim came to this island" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.pause, what: "A short break" },
      { what: "These keys", keys: ["?", "F1"] },
    ],
  },
];

/** `jump` after the world was put somewhere else. */
export function lessonSteps(world: World, jump: () => void): CoachStep[] {
  let walked = 0;
  let u = 0;
  let backs = 0;
  /** Pim on the first island, the pumpkin there or on Pim's head. */
  const home = (): void => {
    if (world.on === 0 && !world.hopping && (world.held === 0 || world.where(0).on === 0)) return;
    world.restart();
    jump();
  };
  /** It fell past everything. */
  const lost = (): boolean => world.held !== 0 && world.row(0) < 0;
  return [
    {
      title: "Walk",
      say: "Pim the dormouse walks with {walk}. Go a little to and fro.",
      begin() {
        home();
        walked = 0;
        u = world.u;
      },
      done() {
        walked += Math.abs(world.u - u);
        u = world.u;
        return walked / 4;
      },
    },
    {
      title: "At the edge",
      say: "Pim never falls. Walk to the right with {walk}, up to the edge, and try to get to the orchard.",
      hint: "Keep walking to the right until Pim stops.",
      begin: home,
      done: () => world.stop !== null,
    },
    {
      title: "Lift",
      say: "The orchard hangs too high, because this island is too heavy. The pumpkin weighs four times as much as Pim. Stand beside it and press {act}.",
      hint: "The button works once “Lift” is shown.",
      begin: home,
      done: () => world.held === 0,
    },
    {
      title: "Throw",
      say: "Carry it to the right edge and press {act}: there Pim throws it over to the orchard. Away from an edge Pim only puts it down.",
      hint: "Put down too early? Lift it again and go on to the right. Off on the wrong side? It comes back.",
      begin: home,
      done() {
        // Off to the left: it is needed once more.
        if (lost()) home();
        return world.held !== 0 && world.where(0).on === 1;
      },
    },
    {
      title: "Step back",
      say: "Now the orchard is the heavy one and sinks out of reach. No harm done: {back} puts everything back as it was when Pim came to this island.",
      begin() {
        backs = world.backs;
      },
      done: () => world.backs > backs,
    },
    {
      title: "Make it lighter",
      say: "The pumpkin has to go where it weighs on nobody. Lift it, carry it to the left edge and throw it off with {act}.",
      hint: "Wrong side? {back} brings it back.",
      begin: home,
      done: () => (lost() ? 1 : world.held === 0 ? 0.5 : 0),
    },
    {
      title: "Hop",
      say: "Without the pumpkin this island rises, and the orchard comes down to meet it. Walk to the right with {walk}: Pim hops by itself.",
      hint: "Still too high? Then the pumpkin is not gone: throw it off the left edge first.",
      done: () => world.on > 0 && !world.hopping,
    },
  ];
}

export interface Lesson {
  jump(): void;
  /** After the last step: the game goes on where Pim stands. */
  play(): void;
  leave(): void;
}

export const createLesson = (root: HTMLElement, world: World, acts: Lesson): Coach =>
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(world, acts.jump),
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => world.input.x !== 0 },
      act: { ...CAPS.act, down: () => world.input.act },
    },
    end: "What gets heavier sinks, and the other end of its beam rises. The lamp hangs three islands further. If you are stuck, wait a little: the game drops a word.",
    play: { text: "Play on", run: acts.play },
    leave: acts.leave,
  });
