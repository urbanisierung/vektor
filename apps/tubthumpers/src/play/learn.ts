/** The lesson, in the roll-top under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, during, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import type { TubSim } from "../core/sim";
import { World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "tubthumpers";

type Name = "steer" | "hop" | "foam" | "thump" | "skid" | "view" | "back" | "pause";
const first = (...lists: (readonly string[])[]): string[] => keyLabels(lists.map((k) => k[0]!));
const CAPS: Readonly<Record<Name, Cap>> = {
  steer: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  hop: { keys: "Space", pad: "A", touch: "Hop" },
  foam: { keys: "Shift", pad: "B", touch: "Foam" },
  thump: { keys: "E", pad: "X", touch: "Thump" },
  skid: { keys: "Q", pad: "RB", touch: "" },
  view: { keys: "C", pad: "Y", touch: "View" },
  back: { keys: "R", pad: "Right stick", touch: "" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On the water",
    rows: [
      { ...CAPS.steer, keys: first(KEYS.up, KEYS.left, KEYS.down, KEYS.right), what: "Steer, or with the arrows. In the air: tip and turn" }, // prettier-ignore
      {
        ...CAPS.hop,
        what: "Hop, hold it for height. Once more in the air: a whirl to where you steer",
      },
      { ...CAPS.foam, what: "Burn foam, on the water and in the air" },
      {
        ...CAPS.thump,
        keys: first(KEYS.thump),
        what: "Send a wave ahead. In the air: dive. On a wall: kick off",
      },
      { ...CAPS.skid, keys: first(KEYS.skid), what: "Skid through tight turns. In the air: roll" },
    ],
  },
  {
    title: "Looking around",
    rows: [
      { ...CAPS.view, what: "The camera watches the ball, or looks ahead" },
      { ...CAPS.back, keys: first(KEYS.back), what: "Look behind" },
      { ...CAPS.pause, what: "Pause" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
  {
    title: "Second player",
    rows: [
      { keys: ["Arrows"], pad: "Left stick", what: "Go where you point" },
      { keys: ["/"], pad: "A", what: "Hop" },
      { keys: ["Right Shift"], pad: "B", what: "Foam" },
      { keys: ["."], pad: "X", what: "Thump" },
      { keys: [","], pad: "RB", what: "Skid" },
    ],
  },
];

/** A tub with nobody else in it. */
export const lessonWorld = (): World => {
  const world = new World({ tub: "rolltop", twist: "none", seed: 21, seconds: 0, teams: [[{ name: "You", boat: "tug" }], []] }); // prettier-ignore
  world.doing.tick = -1e9;
  world.balls[0]!.away = true;
  world.boats[0]!.stand(-15, 0, 1, 0);
  world.onGoal = (_team, ball) => {
    ball.away = true;
  };
  return world;
};
export interface Stage {
  readonly sim: TubSim;
}
export function lessonSteps({ sim }: Stage): CoachStep[] {
  let sum = 0;
  let from = 0;
  let [x, z] = [0, 0];
  let wait = 0;
  let scored = false;
  const walls = during(0.8);
  const burns = during(0.9);
  const turns = during(0.7);
  /** The ball lies ready before the boat, or as it did if it is near enough. */
  const serve = (far: number): void => {
    const { world } = sim;
    const [ball, me] = [world.balls[0]!, world.boats[0]!];
    if (!ball.away && Math.abs(ball.x) < 19) return;
    const side = me.x > 0 ? -1 : 1;
    world.put(ball, Math.max(-14, Math.min(12, me.x + side * far)), 1.4, me.z * 0.4);
  };
  /** It comes back a second after it is gone. */
  const again = (dt: number, far: number): void => {
    const [ball] = sim.world.balls;
    if (!ball!.away) wait = 0;
    else if ((wait += dt) > 1) serve(far);
  };
  return [
    {
      title: "Sail",
      say: "Sail around the tub with {steer}.",
      begin() {
        sum = 0;
        ({ x, z } = sim.world.boats[0]!);
      },
      done() {
        const me = sim.world.boats[0]!;
        sum += Math.min(1, Math.hypot(me.x - x, me.z - z));
        ({ x, z } = me);
        return sum / 45;
      },
    },
    {
      title: "Skid",
      say: "Too wide a turn? Steer and hold {skid}, and the stern swings round.",
      not: ["touch"],
      done(dt) {
        const { input, speed } = sim.world.boats[0]!;
        return turns(dt, input.skid && Math.abs(input.x) > 0.4 && speed > 4);
      },
    },
    {
      title: "Foam",
      say: "The golden rings hold foam: sail through them. Then burn it with {foam}.",
      hint: "The bar at the edge shows how much you have.",
      done: (dt) => burns(dt, sim.world.boats[0]!.boosting),
    },
    {
      title: "Up the wall",
      say: "Water runs down the walls, so you can sail there. Take a run and go straight up.",
      hint: "Steer straight at a long wall and keep going. Foam helps.",
      done: (dt) => walls(dt, sim.world.boats[0]!.wall > 0.6),
    },
    {
      title: "The ball",
      say: "There it is. Hit it with your bow.",
      hint: "The golden ring on the water shows where it will come down.",
      begin() {
        serve(12);
        from = sim.world.boats[0]!.tally.touches;
      },
      done(dt) {
        again(dt, 12);
        return sim.world.boats[0]!.tally.touches > from;
      },
    },
    {
      title: "Thump",
      say: "Now without touching it. Point your bow at the ball and press {thump}: the wave carries it away.",
      hint: "Three boat lengths away is best. A wave gets weaker with every metre.",
      begin() {
        serve(9);
        from = sim.world.boats[0]!.tally.waves;
      },
      done(dt) {
        again(dt, 9);
        return sim.world.boats[0]!.tally.waves > from;
      },
    },
    {
      title: "Belly flop",
      say: "Press {hop}, and in the air {thump}: you dive, and all that floats beside you flies up.",
      hint: "Hold the hop a moment longer, then you are high enough.",
      begin() {
        from = 0;
      },
      done() {
        const { diving } = sim.world.boats[0]!;
        if (diving) from = 1;
        return from === 1 && !diving;
      },
    },
    {
      title: "Down the pipe",
      say: "Your pipe is the one behind you, theirs is the other. Bring the ball into any of them, as you like.",
      hint: "Get behind the ball first, so that it lies between you and the pipe.",
      begin() {
        scored = false;
        serve(12);
        sim.world.onGoal = (_team, ball) => {
          ball.away = true;
          scored = true;
        };
      },
      done(dt) {
        if (!scored) again(dt, 12);
        return scored;
      },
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
      steer: { ...CAPS.steer, down: () => stage.sim.world.boats[0]!.input.x !== 0 || stage.sim.world.boats[0]!.input.y !== 0 }, // prettier-ignore
      hop: { ...CAPS.hop, down: () => stage.sim.world.boats[0]!.input.hop },
      foam: { ...CAPS.foam, down: () => stage.sim.world.boats[0]!.input.boost },
      thump: { ...CAPS.thump, down: () => stage.sim.world.boats[0]!.input.thump },
      skid: { ...CAPS.skid, down: () => stage.sim.world.boats[0]!.input.skid },
    },
    end: "That is all it takes. The drills teach the rest: wave jumps, whirls, saves and flying.",
    play: { text: "Play a match", run: acts.play },
    leave: acts.leave,
  });
