/** The lesson of Kettle Run, in a garden of its own (`core/levels/lesson.ts`), and what its page of keys says. */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import { F, FOE, GONE, S, type World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "kettlerun";

type Name = "run" | "jump" | "steam" | "down" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  run: { keys: keyLabels(["KeyA", "KeyD"]), pad: "Left stick", touch: "Left thumb" },
  jump: { keys: keyLabels(KEYS.jump.slice(0, 1)), pad: "A", touch: "Jump" },
  steam: { keys: "Shift", pad: "X", touch: "Steam" },
  down: { keys: "S", pad: "Stick down", touch: "Pull down" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};

export const keyGroups = (): KeyGroup[] => [
  {
    title: "Tilly",
    rows: [
      { ...CAPS.run, keys: keyLabels([...KEYS.left, ...KEYS.right]), what: "Run" },
      {
        ...CAPS.jump,
        keys: keyLabels(KEYS.jump),
        what: "Jump. Hold it to jump higher. At a wall it kicks off",
      },
      { ...CAPS.jump, what: "Once more in the air: a puff of steam, for one portion of water" },
      {
        ...CAPS.steam,
        keys: keyLabels(KEYS.steam),
        what: "Burst forward, for one portion of water. Blows foes away, spins pinwheels, breaks jars",
      },
      { ...CAPS.down, keys: keyLabels(KEYS.down), what: "In the air: come down hard, breaks pots" },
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

/** Seconds until a foe that is needed comes back. */
const AGAIN = 1.5;

export function lessonSteps(world: World): CoachStep[] {
  const { level, at } = world;
  const fresh = world.state.slice();
  /** The furthest step that has begun. */
  let last = -1;
  let seen = false;
  let gone = 0;

  /** To the place of step `n`, with all pots, foes and drops whole. */
  const put = (n: number): void => {
    const { state: s } = world;
    const tick = s[S.tick]!;
    s.set(fresh);
    s[S.tick] = tick;
    s[S.candle] = n - 1;
    const [x, y] = world.home;
    [s[S.x], s[S.y]] = [x, y];
    for (let i = 1; i < n; i++) if (i === 6) s[at.gates] = 1;
    world.events?.push({ kind: "back", x, y, n: 0 });
  };
  /** Nobody who plays on is moved: only who comes back or has skipped something. */
  const begin = (n: number) => (): void => {
    seen = false;
    gone = 0;
    const x = world.state[S.x]!;
    const home = n ? level.candles[n - 1]![0] : level.start[0];
    if (n <= last || Math.abs(x - home) > 14 || world.state[S.done]! > 0) put(n);
    last = Math.max(last, n);
  };
  const stands = (x: number, y: number): boolean => {
    const { state: s } = world;
    return s[S.on]! > 0 && s[S.x]! > x && s[S.y]! >= y - 0.05;
  };
  /** A foe that is gone although the step needs it. */
  const revive = (i: number, dt: number): void => {
    const { state: s } = world;
    const o = at.foes + i * FOE;
    if (s[o + F.mood] !== GONE) gone = 0;
    else if ((gone += dt) > AGAIN) {
      for (let k = 0; k < FOE; k++) s[o + k] = fresh[o + k]!;
    }
  };
  const steps: Omit<CoachStep, "begin">[] = [
    {
      title: "Run",
      say: "Tilly runs with {run}. Off to the right.",
      done: () => (world.state[S.x]! - level.start[0]) / 8,
    },
    {
      title: "Jump",
      say: "{jump} jumps, and the longer you hold it, the higher. Up onto the brick.",
      hint: "A tap is too low for it. Keep {jump} held until she is at the top.",
      done: () => stands(12.6, 2.6),
    },
    {
      title: "Puff",
      say: "Too high for one jump? Press {jump} once more in the air: a puff of steam. It costs one portion of water, at the top left.",
      hint: "Press it at the top of the first jump. A little water comes back by itself.",
      done() {
        const { state: s } = world;
        seen ||= s[S.puffed]! > 0;
        return seen ? (stands(24.6, 5.2) ? 1 : 0.5) : 0;
      },
    },
    {
      title: "Kick off a wall",
      say: "Walk in below the post and jump at the wall. Press {jump} again when she touches it: she kicks off to the other side. So on, from wall to wall, until you are up.",
      hint: "Let go of {jump} in between and press it at each wall. It costs no water.",
      done() {
        const { state: s } = world;
        // Only a kick gives this speed with the hands locked.
        seen ||= s[S.lock]! > 0 && s[S.vy]! > 10;
        return seen ? (stands(43.6, 8) ? 1 : 0.5) : 0;
      },
    },
    {
      title: "Come down hard",
      say: "Jump over a pot and press {down} in the air. Pots break, and most hold water.",
      hint: "From straight above it. There is a second pot.",
      done() {
        const { state: s } = world;
        seen ||= s[S.slam]! > 0;
        const [a, b] = [s[at.pots]!, s[at.pots + 1]!];
        // Broken by steam: that was another lesson.
        if (!seen && a && b) s[at.pots] = s[at.pots + 1] = 0;
        return seen && (a || b) ? 1 : 0;
      },
    },
    {
      title: "Burst",
      say: "Never jump on bristles. {steam} bursts forward in steam and blows them away, for one portion of water.",
      hint: "Face it and press {steam} from close by. No water? Wait a moment, dew fills it a little.",
      done: () => world.state[at.foes + F.mood] === GONE,
    },
    {
      title: "Spin the pinwheel",
      say: "The gate is shut. Burst through the pinwheel with {steam} and it opens.",
      hint: "Over the water first: fall in, and you are back at the last tea light. That is all a fall costs.",
      done: () => world.state[at.gates]! > 0,
    },
    {
      title: "Boil",
      say: "Water is your health, too: thorns and foes spill it. Take the drops until the tank is full. Then you boil, and for seven seconds nothing can hurt you.",
      hint: "There is a second row higher up: jump through it.",
      done() {
        const { state: s } = world;
        if (s[S.boil]! > 0) return true;
        let left = 0;
        for (let i = at.drops; i < at.pots; i++) if (s[i] === 0 && fresh[i] === 0) left++;
        // All taken, and steam used up some of it.
        if (left < 5) for (let i = at.drops; i < at.pots; i++) s[i] = 0;
        return Math.min(0.95, s[S.water]! / 8);
      },
    },
    {
      title: "Bounce",
      say: "Jump on the woodlouse and it curls up. Land on it once more and it throws you high, up onto the wall if you like.",
      hint: "Jump first, then come down on it. Steam blows it away, but another one comes.",
      done(dt) {
        const { state: s } = world;
        if (s[S.rising] === 2) return true;
        revive(2, dt);
        return s[at.foes + 2 * FOE + F.mood] === 1 ? 0.5 : 0;
      },
    },
    {
      title: "The stove",
      say: "Every level ends at a stove. Bring the kettle there.",
      done: () => world.state[S.done]! > 0,
    },
  ];
  return steps.map((step, n) => ({ ...step, begin: begin(n) }));
}

export function createLesson(
  root: HTMLElement,
  world: World,
  keys: ReadonlySet<string>,
  on: { play(): void; leave(): void },
): Coach {
  const down = (codes: readonly string[]) => (): boolean => codes.some((c) => keys.has(c));
  const told = "Three sugar cubes hide in every level, and tea lights keep your place.";
  return createCoach(root, {
    game: GAME,
    caps: {
      ...CAPS,
      run: { ...CAPS.run, down: down([...KEYS.left, ...KEYS.right]) },
      jump: { ...CAPS.jump, down: down(KEYS.jump) },
      steam: { ...CAPS.steam, down: down(KEYS.steam) },
      down: { ...CAPS.down, down: down(KEYS.down) },
    },
    steps: lessonSteps(world),
    end: { keys: `${told} {pause} makes a break, ? shows all keys.`, touch: told },
    play: { text: "Play The Pond", run: on.play },
    leave: on.leave,
  });
}
