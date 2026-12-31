/** The lesson, in a yard of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import { hallOf } from "../core/halls";
import { setOut, World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "thaw";
type Name = "move" | "leap" | "careful" | "down" | "ember" | "thrust" | "parry" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  move: { keys: ["A", "D"], pad: "Left stick", touch: "Left thumb" },
  leap: { keys: "Space", pad: "A", touch: "Leap" },
  careful: { keys: "Shift", pad: "LB", touch: "Careful" },
  down: { keys: "S", pad: "Stick down", touch: "Thumb down" },
  ember: { keys: "E", pad: "Y", touch: "Ember" },
  thrust: { keys: "J", pad: "X", touch: "Thrust" },
  parry: { keys: "K", pad: "B", touch: "Parry" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
const key = (name: keyof typeof KEYS): string => keyLabels([KEYS[name][0]])[0]!;
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On her feet",
    rows: [
      { ...CAPS.move, keys: [key("left"), key("right")], what: "Run. The arrows do the same" },
      { ...CAPS.leap, keys: ["Space", key("up")], what: "Leap. From a run it carries further. Also: up, and pull up" }, // prettier-ignore
      { ...CAPS.careful, what: "Careful steps. They never go over an edge, and thin ice holds" },
      { ...CAPS.down, keys: key("down"), what: "Crouch; at an edge let yourself down; let go" },
    ],
  },
  {
    title: "Ember and blade",
    rows: [
      { ...CAPS.ember, keys: key("ember"), what: "Hold it to ice. By a fire: sit, and the hour goes by" }, // prettier-ignore
      { ...CAPS.thrust, keys: [key("thrust"), "Left click"], what: "Thrust" },
      { ...CAPS.parry, keys: [key("parry"), "Right click"], what: "Ward off a blow as it falls" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.pause, what: "The hour stands still" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];
export const lessonWorld = (): World => new World(hallOf("lesson"), setOut({ time: 480, runs: false, gentle: true })); // prettier-ignore

/** Where the parts of the yard are, metres. `lesson.test.ts` plays them. */
export const YARD = { begin: 3.5, gap: 17, wall: 24, over: 30, thin: 40, ice: 48, fire: 52, guard: 60 } as const; // prettier-ignore
export interface Stage {
  readonly world: World;
}
export function lessonSteps(stage: Stage): CoachStep[] {
  let sum = 0;
  let from = 0;
  /** Nearer to a place: 1 there. */
  const along = (a: number, b: number): number => Math.min(0.99, (stage.world.hero.x - a) / (b - a)); // prettier-ignore
  /** Whoever goes back to a step is put before its place, or a step that is taken early begins further on. */
  const at = (x: number, y = 3): void => {
    const { hero } = stage.world;
    if (hero.x > x - 14 && hero.x < x + 2) return;
    Object.assign(hero, { x, y, vx: 0, vy: 0, state: "stand", t: 0, dir: 1, top: y });
  };
  const past = (a: number, b: number): number | boolean => (stage.world.onFeet && stage.world.hero.x > b ? true : along(a, b)); // prettier-ignore
  return [
    {
      title: "Run",
      say: "Run with {move}. She needs a step to get going, and one to stop.",
      begin() {
        sum = 0;
        from = stage.world.hero.x;
      },
      done() {
        const { x } = stage.world.hero;
        sum += Math.abs(x - from);
        from = x;
        return sum / 6;
      },
    },
    {
      title: "Leap",
      say: "Run to the right and press {leap}: she leaps from the very edge. Fallen in? Climb out with {leap}.",
      begin: () => at(8),
      done: () => past(10, YARD.gap + 0.4),
    },
    {
      title: "Climb",
      say: "Stand before the wall and press {leap}: she catches the edge. Once more pulls her up.",
      hint: "Go right up to the wall first.",
      begin: () => at(20),
      done: () => (stage.world.onFeet && stage.world.hero.y > 5.9 ? true : 0),
    },
    {
      title: "Careful",
      say: "Get down on the other side. The floor behind is thin: hold {careful} and go over it with {move}. Careful steps do not break it.",
      hint: "At an edge {down} lets her down slowly. If the ice breaks, climb out and go on.",
      begin: () => at(28, 6),
      done: () => past(30, YARD.thin + 0.3),
    },
    {
      title: "The ember",
      say: "Clear ice is thin. Stand before it and hold {ember} until it is water.",
      begin: () => at(44),
      done: () => past(41, YARD.ice + 0.4),
    },
    {
      title: "The fire",
      say: "That cost some of the ember. A brazier feeds it, warms her, and is where she comes back to after a fall.",
      begin: () => at(50),
      done: () => stage.world.hearth >= 0,
    },
    {
      title: "Parry",
      say: "A guard of frost. Go to him; she draws by herself. Press {parry} when his pike comes down.",
      hint: "He draws back first. Wait for the moment at which the pike comes forward.",
      begin() {
        const guard = stage.world.foes[0];
        // He may have been beaten already.
        if (guard?.doing === "gone") Object.assign(guard, { hp: 3, doing: "asleep", t: 0 });
        at(56);
        sum = 0;
      },
      done() {
        const { events, eventCount } = stage.world;
        for (let i = 0; i < eventCount; i++) if (events[i]!.what === "clash") sum++;
        const guard = stage.world.foes[0];
        return sum > 0 || guard?.doing === "gone";
      },
    },
    {
      title: "Thrust",
      say: "After a parry he stands open: {thrust}. Three hits, and he is ice again.",
      begin: () => at(56),
      done() {
        const guard = stage.world.foes[0];
        return !guard || guard.doing === "gone" ? true : (3 - guard.hp) / 3;
      },
    },
  ];
}
export function createLesson(
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach {
  // prettier-ignore
  const input = (): World["input"] => stage.world.input;
  return createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      move: { ...CAPS.move, down: () => input().x !== 0 },
      leap: { ...CAPS.leap, down: () => input().leap },
      careful: { ...CAPS.careful, down: () => input().careful },
      down: { ...CAPS.down, down: () => input().y < 0 },
      ember: { ...CAPS.ember, down: () => input().ember },
      thrust: { ...CAPS.thrust, down: () => input().thrust },
      parry: { ...CAPS.parry, down: () => input().parry },
    },
    end: "The palace stands for one hour. What is ice now will be water later: a way may close, and another one open.",
    play: { text: "To the palace", run: acts.play },
    leave: acts.leave,
  });
}
