/** Finds keys that finish a level: many tries at once, the best go on. For tests and for playing the page by itself. */
import { type Level, type Spot } from "./level";
import { Button, S, World } from "./world";

/** Ticks that a move is held if nothing else is said. */
export const HOLD = 6;
const MOVES: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [1, 0, Button.jump],
  [0, 0, 0],
  [0, 0, Button.jump],
  [-1, 0, 0],
  [-1, 0, Button.jump],
  [1, 0, Button.steam],
  [-1, 0, Button.steam],
  [0, -1, 0],
];
export const press = (world: World, move: number): void => {
  const [x, y, buttons] = MOVES[move]!;
  world.input.x = x;
  world.input.y = y;
  world.input.buttons = buttons;
};

export interface Options {
  /** Which moves may be used. */
  moves?: readonly number[];
  wide?: number;
  /** Seconds at most. */
  seconds?: number;
  /** Ticks that a move is held: 12 is a slow player. */
  hold?: number;
}
interface Try {
  state: Float64Array;
  score: number;
  goal: number;
  from: Try | null;
  move: number;
}

export function solve(
  level: Level,
  way: readonly Spot[],
  { moves = MOVES.map((_, i) => i), wide = 260, seconds = 200, hold = HOLD }: Options = {},
  first?: Float64Array,
): { moves: string; state: Float64Array } | { stuck: Spot; next: Spot } {
  const world = new World(level);
  world.events = null;
  const fallen = world.state[S.falls]!;
  const aims = [...way, level.goal];
  const score = (t: Try): number => {
    const [ax, ay] = aims[Math.min(t.goal, aims.length - 1)]!;
    const dx = Math.abs(ax - t.state[S.x]!);
    const dy = Math.abs(ay - t.state[S.y]!);
    return t.goal * 1000 - dx - dy * (dx < 6 ? 1 : 0.15) + t.state[S.water]! * 0.4;
  };
  let tries: Try[] = [
    { state: (first ?? world.state).slice(), score: 0, goal: 0, from: null, move: 0 },
  ];
  const base = tries[0]!.state[S.falls]! || fallen;
  let best = tries[0]!;
  for (let depth = 0; depth < (seconds * 60) / hold; depth++) {
    const seen = new Map<string, Try>();
    for (const t of tries)
      for (const move of moves) {
        world.state = t.state.slice();
        press(world, move);
        for (let k = 0; k < hold; k++) world.step();
        const { state: s } = world;
        if (s[S.falls]! > base) continue;
        let { goal } = t;
        const next: Try = { state: s, score: 0, goal, from: t, move };
        while (goal < way.length) {
          const [ax, ay] = way[goal]!;
          // A place on the way is reached by being there, sugar by taking it, a wheel by spinning it.
          const lump = level.sugar.findIndex((l) => l === way[goal]);
          const gate = level.gates.findIndex((g) => g.wx === ax && g.wy === ay);
          const there =
            lump >= 0
              ? (s[S.sugar]! & (1 << lump)) !== 0
              : gate >= 0
                ? s[world.at.gates + gate] !== 0
                : Math.abs(ax - s[S.x]!) < 1.6 && Math.abs(ay - s[S.y]!) < 0.8;
          if (!there) break;
          next.goal = ++goal;
        }
        if (goal === way.length && s[S.done]! > 0) {
          let text = "";
          for (let at: Try | null = next; at?.from; at = at.from) text = at.move + text;
          return { moves: text, state: s };
        }
        next.score = score(next);
        const key = `${goal},${Math.round(s[S.x]! * 2.5)},${Math.round(s[S.y]! * 2.5)},${Math.round(s[S.vx]! / 5)},${Math.round(s[S.vy]! / 6)},${s[S.held]! & 1},${Math.floor(s[S.water]!)}`;
        const known = seen.get(key);
        if (!known || known.score < next.score) seen.set(key, next);
      }
    // The best ones, but not all from the same spot.
    const crowd = new Map<string, number>();
    tries = [];
    for (const t of [...seen.values()].toSorted((a, b) => b.score - a.score)) {
      const cell = `${t.goal},${Math.round(t.state[S.x]! / 1.5)},${Math.round(t.state[S.y]! / 1.5)}`;
      const n = crowd.get(cell) ?? 0;
      if (n >= 9) continue;
      crowd.set(cell, n + 1);
      tries.push(t);
      if (tries.length >= wide) break;
    }
    if (!tries[0]) break;
    if (tries[0].score > best.score) best = tries[0];
  }
  return {
    stuck: [best.state[S.x]!, best.state[S.y]!],
    next: aims[Math.min(best.goal, aims.length - 1)]!,
  };
}
