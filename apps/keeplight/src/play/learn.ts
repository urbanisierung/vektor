/** The lesson of Keeplight: a small sea with cards of its own, so that nothing the player knows is touched. And the page of keys. */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  type KeyGroup,
} from "@vektor/shell";
import { createEvening, keyOf } from "../cards/evening";
import type { Library, Shelf } from "../cards/library";
import { DAY, type Memory } from "../cards/memory";
import { type CardSet, PER_ISLAND } from "../cards/set";
import { type FlightSim, Fly, turnTo } from "../fly/flight";
import type { Chart } from "./chart";
import type { Round } from "./round";

export const GAME = "keeplight";

/** Keeps nothing. */
export const lessonShelf: Shelf = {
  lasting: true,
  get: async () => undefined,
  set: async () => true,
};
const [NEW, SAY, WRITE] = [0, 1, 2] as const;
export const lessonSet = (): CardSet[] => [
  {
    id: "lesson",
    name: "First lamps",
    ask: "front",
    cards: [
      ["How many cards fit on one island?", String(PER_ISLAND)],
      ["6 × 7", "42"],
      ["3 × 5", "15"],
      ["2 × 2", "4"],
      ["5 × 5", "25"],
      ["10 × 10", "100"],
      ["9 × 9", "81"],
    ].map(([front, back], i) => ({ id: String(i), front: front!, back: back! })),
  },
];

const CAPS = {
  left: { keys: ["A", "←"], pad: "Left stick", touch: "Left thumb" },
  right: { keys: ["D", "→"], pad: "Left stick", touch: "Left thumb" },
  up: { keys: ["W", "↑"], pad: "Left stick", touch: "Left thumb" },
  down: { keys: ["S", "↓"], pad: "Left stick", touch: "Left thumb" },
  wings: { keys: "Space", pad: "A", touch: "Wings" },
  dive: { keys: "Shift", pad: "B", touch: "Thumb down" },
  rings: { keys: ["1", "2", "3"], pad: ["X", "Y", "B"], touch: "Tap a ring" },
  on: { keys: "Enter", pad: "A", touch: "Tap the button" },
  judge: { keys: ["1", "2", "3"], pad: ["X", "Y", "B"], touch: "Tap a button" },
  menu: { keys: "Esc", pad: "Start", touch: "Menu" },
} as const satisfies Record<string, Cap>;

export const keyGroups = (): KeyGroup[] => [
  {
    title: "In the air",
    rows: [
      { ...CAPS.left, what: "Turn left" },
      { ...CAPS.right, what: "Turn right" },
      { ...CAPS.up, what: "Climb" },
      { ...CAPS.down, what: "Go down" },
      { ...CAPS.wings, what: "Beat the wings: up, as long as the breath lasts" },
      { ...CAPS.dive, what: "Dive" },
    ],
  },
  {
    title: "At a lamp",
    rows: [
      { ...CAPS.rings, what: "Fly through the left, middle or right ring" },
      { ...CAPS.on, what: "Go on, show the answer, check what you wrote" },
      { ...CAPS.judge, what: "I knew it, almost, not yet" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.menu, what: "To the harbour: your sets and settings" },
      { what: "These keys", keys: ["?", "F1"] },
    ],
  },
];

export interface LessonParts {
  sim: FlightSim;
  round: Round;
  library: Library;
  chart: Chart;
  now(): number;
  /** The camera jumps to the bird. */
  cut(): void;
}

/** Metres from the lamp at which a step puts the bird, and from where on it does. */
const [NEAR, LOST] = [85, 170];

export function lessonSteps({ sim, round, library, chart, now, cut }: LessonParts): CoachStep[] {
  const { floats } = sim;
  const set = library.sets[0]!;
  const keys = set.cards.map((c) => keyOf(set, c));
  const known = (days: number, reps: number, due: boolean): Memory => ({
    due: now() + (due ? -1 : 30 * DAY),
    last: now() - days * DAY,
    stability: 12,
    difficulty: 5,
    reps,
    lapses: 0,
    held: true,
  });
  /** Everything known, some of it better, and one card as the step needs it. */
  const ask = (card: number, memory: Memory | null): void => {
    keys.forEach((key, i) => library.memories.set(key, known(i < 3 ? 40 : (i - 3) * 14, 5, false)));
    if (memory) library.memories.set(keys[card]!, memory);
    else library.memories.delete(keys[card]!);
    for (const key of keys) chart.light(key, now());
    round.start(createEvening(library.sets, library.memories, now(), { typing: true }));
  };
  const quiet = (): void => {
    ask(NEW, null);
    round.start(null);
  };
  /** Not too far from the lamp, or one flies for minutes. */
  const near = (card: number): void => {
    const s = chart.spot(keys[card]!)!;
    const [dx, dz] = [floats[0]! - s.x, floats[2]! - s.z];
    if (Math.hypot(dx, dz) < LOST) return;
    // From the side of the lighthouse.
    const l = Math.hypot(s.x, s.z) || 1;
    sim.place(
      s.x - (s.x / l) * NEAR,
      s.y + 28,
      s.z - (s.z / l) * NEAR,
      Math.atan2(-s.x / l, -s.z / l),
    );
    cut();
  };

  let [left, right] = [0, 0];
  let yaw = 0;
  let high = 0;
  let asked = false;
  /** The last lamp's own warm air is behind the bird. */
  let cold = false;
  const wings = during(1.4);
  const warm = during(0.5);
  /** What is asked now is answered. */
  const answered = (): number => {
    asked ||= round.state === "ask";
    return asked ? (round.evening?.left ? 0.5 : 1) : 0;
  };

  const steps: CoachStep[] = [
    {
      title: "Wings",
      say: "You are a paper bird and cannot fall. Hold {wings} and beat your wings: up you go. The line at the bottom is your breath, it comes back while you glide.",
      hint: "Hold it for a second or two.",
      begin: quiet,
      done: (dt) => wings(dt, floats[Fly.beat]! > 0.6),
    },
    {
      title: "Steer",
      say: {
        keys: "Turn with {left} and {right}, to both sides.",
        pad: "Turn with the {left}, to both sides.",
        touch: "Drag your left thumb to both sides.",
      },
      begin() {
        quiet();
        left = right = 0;
        yaw = floats[Fly.yaw]!;
      },
      done() {
        const by = turnTo(yaw, floats[Fly.yaw]!);
        yaw = floats[Fly.yaw]!;
        if (by > 0) left = Math.min(0.5, left + by);
        else right = Math.min(0.5, right - by);
        return left + right;
      },
    },
    {
      title: "Dive",
      say: {
        keys: "{dive} dives, and that makes you fast. {up} and {down} are for gentle ways up and down.",
        pad: "{dive} dives, and that makes you fast. The {up} is for gentle ways up and down.",
        touch: "Pull your left thumb down to dive. That makes you fast. Push it up to climb.",
      },
      begin() {
        quiet();
        high = floats[1]!;
        // Close above the water there is nowhere to dive to.
        if (high < 26) {
          sim.place(floats[0]!, 46, floats[2]!, floats[Fly.yaw]!);
          high = 46;
          cut();
        }
      },
      done() {
        high = Math.max(high, floats[1]!);
        return floats[Fly.pitch]! < -0.35 ? (high - floats[1]!) / 9 : 0;
      },
    },
    {
      title: "A lamp that calls",
      say: "Every lamp is a card. Those under a blue ray call you tonight: fly to this one.",
      hint: "Turn until the ray is ahead of you. Then let go of everything: the bird leans to the lamp by itself.",
      begin() {
        ask(NEW, null);
        near(NEW);
      },
      done: () => round.state === "ask",
    },
    {
      title: "A new card",
      say: "A new lamp shows both sides of its card at once. Read them, then {on}.",
      begin() {
        if (round.evening?.waits(keys[NEW]!)) return;
        ask(NEW, null);
        near(NEW);
      },
      done() {
        const seen = round.evening!.ask(keys[NEW]!).form !== "learn";
        // Or the same lamp would ask at once, before anybody has said what the rings are.
        if (seen) round.start(null);
        return seen;
      },
    },
    {
      title: "Three rings",
      say: {
        keys: "Now the same lamp asks. Three rings, three answers: {rings} flies you through the left, middle or right one.",
        pad: "Now the same lamp asks. Three rings, three answers: {rings} flies you through the left, middle or right one.",
        touch: "Now the same lamp asks. Three rings, three answers: tap the right one.",
      },
      hint: "Turn back to the lamp under the blue ray. A wrong ring costs nothing: the lamp asks again.",
      begin() {
        asked = false;
        ask(NEW, known(1, 1, true));
        near(NEW);
      },
      done: answered,
    },
    {
      title: "Say it",
      say: "Cards you know better ask without rings. Say the answer out loud, look at it with {on}, and be honest: {judge}.",
      hint: "Turn until you see the next blue ray and fly there. “Not yet” is a good answer, too: the lamp then comes back sooner.",
      begin() {
        asked = false;
        ask(SAY, known(20, 3, true));
        near(SAY);
      },
      done: answered,
    },
    {
      title: "Write it",
      say: "Some want it in writing. Type the answer, then {on}.",
      hint: "The card opens at the next blue ray. A small slip still counts.",
      begin() {
        asked = false;
        ask(WRITE, known(20, 2, true));
        near(WRITE);
      },
      done: answered,
    },
    {
      title: "Warm air",
      say: "The brighter a lamp, the better you know its card. Over the days it dims, and calls again. Bright lamps warm the air: glide low over one and it lifts you.",
      hint: "Straight over a lamp, not beside it. It lifts you without your wings.",
      begin() {
        cold = false;
        if (round.evening) round.start(null);
        near(WRITE);
      },
      done(dt) {
        const air = floats[Fly.warm]!;
        cold ||= air < 0.04;
        return warm(dt, cold && air > 0.18);
      },
    },
  ];
  return steps.filter((s) => s.title !== "Write it" || library.settings.typing);
}

export function createLesson(
  root: HTMLElement,
  parts: LessonParts,
  keys: ReadonlySet<string>,
  on: { play(): void; leave(): void },
): Coach {
  const down = (...codes: string[]) => ({ down: () => codes.some((c) => keys.has(c)) });
  const told =
    "An evening takes about ten minutes. New set in the harbour takes your own cards, and Share gives them to your class.";
  return createCoach(root, {
    game: GAME,
    caps: {
      ...CAPS,
      left: { ...CAPS.left, ...down("KeyA", "ArrowLeft") },
      right: { ...CAPS.right, ...down("KeyD", "ArrowRight") },
      up: { ...CAPS.up, ...down("KeyW", "ArrowUp") },
      down: { ...CAPS.down, ...down("KeyS", "ArrowDown") },
      wings: { ...CAPS.wings, ...down("Space") },
      dive: { ...CAPS.dive, ...down("ShiftLeft", "ShiftRight") },
    },
    steps: lessonSteps(parts),
    end: { keys: `${told} ? shows all keys.`, touch: told },
    play: { text: "To the harbour", run: on.play },
    leave: on.leave,
  });
}
