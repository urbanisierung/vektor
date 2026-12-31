/** Mazes that nobody has drawn: the garden of the day, and those of the endless night. Mirrored as the drawn ones, without a dead end. */
import { Bot } from "./bot";
import { Chance, seedOf } from "./chance";
import { type GardenName, GARDENS } from "./levels";
import { beside, DX, DY, Edge, Ground, type Maze, mirrored, parseMaze, troubles } from "./maze";
import { type Fitted, sec } from "./tuning";
import { type Goal, type Night, World } from "./world";

export interface Plan {
  /** Cells across the half, with the middle, and down. */
  half: number;
  high: number;
  animals: string;
  sheds: number;
  balls?: number;
  sprinklers?: number;
}
/** Opens a way out of every dead end, where that helps most. */
function mend(rows: string[][]): boolean {
  const wide = rows[0]!.length;
  for (let i = 0; i < 60; i++) {
    const maze = parseMaze(mirrored(rows.map((r) => r.join("")).join("\n")));
    const wrong = troubles(maze);
    if (wrong.length === 0) return true;
    const spot = wrong.filter((t) => t.startsWith("dead")).map((t) => t.split(" ").at(-1)!.split(",").map(Number)).find(([x]) => x! * 2 + 1 < wide); // prettier-ignore
    if (!spot) return false;
    const [x, y] = spot as [number, number];
    const c = y * maze.w + x;
    let [best, least] = [-1, 99];
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, c, d);
      if (o < 0 || maze.ground[o] !== Ground.grass || maze.edge[c * 4 + d] !== Edge.hedge) continue;
      const v = ways(maze, o) + (d % 2 ? 0 : 0.5);
      if (v < least) [best, least] = [d, v];
    }
    if (best < 0) return false;
    let gx = x * 2 + 1 + DX[best]!;
    if (gx >= wide) gx = 2 * (wide - 1) - gx;
    rows[y * 2 + 1 + DY[best]!]![gx] = " ";
  }
  return false;
}
const ways = (maze: Maze, c: number): number =>
  [0, 1, 2, 3].filter((d) => maze.open[c]! & (1 << d)).length;

/** A drawing, as those in `levels.ts`. */
export function growMaze(seed: number, plan: Plan): string {
  const { half, high } = plan;
  for (let round = 0; ; round++) {
    const chance = new Chance(seed + round * 7907);
    const wide = half * 2;
    const rows: string[][] = Array.from({ length: high * 2 + 1 }, (_, y) =>
      Array.from({ length: wide }, (__, x): string =>
        x === 0 || y === 0 || y === high * 2 ? "#" : x % 2 && y % 2 ? "." : y % 2 ? "|" : "-",
      ),
    );
    const been = new Set<number>([half - 1]);
    const path = [half - 1];
    while (path.length > 0) {
      const c = path.at(-1)!;
      const [x, y] = [c % half, Math.floor(c / half)];
      const free = [0, 1, 2, 3].filter((d) => {
        const [nx, ny] = [x + DX[d]!, y + DY[d]!];
        return nx >= 0 && ny >= 0 && nx < half && ny < high && !been.has(ny * half + nx);
      });
      if (free.length === 0) {
        path.pop();
        continue;
      }
      const d = free[chance.below(free.length)]!;
      const o = (y + DY[d]!) * half + x + DX[d]!;
      rows[y * 2 + 1 + DY[d]!]![x * 2 + 1 + DX[d]!] = " ";
      been.add(o);
      path.push(o);
    }
    // More ways round: a chase needs them.
    for (let i = 0; i < half * high * 0.16; i++) {
      const [x, y] = [1 + chance.below(wide - 1), 1 + chance.below(high * 2 - 1)];
      if ((x + y) % 2 === 1) rows[y]![x] = " ";
    }
    if (!mend(rows)) continue;
    const cells = Array.from({ length: half * (high - 3) }, (_, c) => c);
    const some = chance.some(cells, 40);
    const put = (sign: string, may: (c: number) => boolean = () => true): void => {
      const at = some.findIndex((c) => may(c) && rows[Math.floor(c / half) * 2 + 1]![(c % half) * 2 + 1] === "."); // prettier-ignore
      if (at < 0) return;
      const c = some.splice(at, 1)[0]!;
      rows[Math.floor(c / half) * 2 + 1]![(c % half) * 2 + 1] = sign;
    };
    rows[high * 2 - 1]![wide - 1] = "@";
    for (let i = 0; i < plan.sheds; i++) put("S", (c) => c > half * 2);
    for (let i = 0; i < (plan.sprinklers ?? 0); i++) put("w");
    for (let i = 0; i < (plan.balls ?? 0); i++) put("o");
    // One of each on its own side, far from the start.
    const text = mirrored(rows.map((r) => r.join("")).join("\n")).split("\n").map((r) => [...r]); // prettier-ignore
    const far = chance.some(Array.from({ length: (half * 2 - 1) * Math.ceil(high * 0.45) }, (_, c) => c), 60); // prettier-ignore
    for (const animal of plan.animals) {
      const c = far.find((f) => text[Math.floor(f / (half * 2 - 1)) * 2 + 1]![(f % (half * 2 - 1)) * 2 + 1] === "."); // prettier-ignore
      if (c !== undefined) text[Math.floor(c / (half * 2 - 1)) * 2 + 1]![(c % (half * 2 - 1)) * 2 + 1] = animal; // prettier-ignore
    }
    const drawing = text.map((r) => r.join("")).join("\n");
    if (troubles(parseMaze(drawing)).length === 0) return drawing;
  }
}

export interface Garden {
  night: Night;
  garden: GardenName;
  says: string;
  par: number;
}
const LOOKS = GARDENS.map((g) => g.id);

/** A candidate for the day: the first that the computer finishes is that of the day. */
function candidate(day: string, round: number): Omit<Garden, "par"> {
  const seed = seedOf(`${day}/${round}`);
  const chance = new Chance(seed);
  const garden = LOOKS[seedOf(day) % LOOKS.length]!;
  const animals = ["fg", "fh", "bh", "gb", "fgh", "mf", "fbg", "hm"][chance.below(8)]!;
  const kind = chance.below(3);
  const plan: Plan = { half: 5 + chance.below(3), high: 7 + chance.below(3), animals, sheds: 1, sprinklers: garden === "kitchen" ? 1 : 0, balls: kind === 1 ? 4 : 0 }; // prettier-ignore
  const share = garden === "glasshouse" ? 0.8 : 0;
  const goal: Goal = kind === 1 ? { kind: "balls" } : share ? { kind: "hold", share } : { kind: "mow" }; // prettier-ignore
  return {
    garden,
    says:
      kind === 1
        ? "Find the croquet balls."
        : share
          ? "Four fifths of it short at once."
          : "Mow every path.",
    night: { maze: growMaze(seed, plan), goal, seed, rockets: garden === "lawn", ...(share && kind !== 1 ? { regrow: 70 } : {}) }, // prettier-ignore
  };
}
/** The garden of a day. `pause` is awaited every few milliseconds: proving that it can be won takes a while. */
export async function findDay(day: string, pause: () => Promise<unknown>): Promise<Garden> {
  for (let round = 0; ; round++) {
    const found = candidate(day, round);
    await pause();
    const world = new World(found.night);
    const bot = new Bot(world);
    let steps = 0;
    for (; steps < sec(200) && world.phase !== "won" && world.phase !== "lost"; steps++) {
      bot.think();
      world.step();
      world.eventCount = 0;
      if (steps % 600 === 599) await pause();
    }
    if (world.phase === "won" && world.catches <= 1)
      return { ...found, par: Math.round((steps / 60) * 1.15) };
  }
}

/** Night `n` of the endless one, from 0. It gets larger, fuller and quicker. */
export function endless(
  seed: number,
  n: number,
  points: number,
  chain: number,
  lives: number,
  fitted: Fitted,
): Omit<Garden, "par"> {
  // prettier-ignore
  const own = seed + n * 104729;
  const chance = new Chance(own);
  const crowd = Math.min(5, 1 + Math.floor((n + 1) / 2));
  const animals = chance.some(["f", "g", "h", "b", "m"], crowd).join("");
  const garden = LOOKS[n % LOOKS.length]!;
  return {
    garden,
    says: `Night ${n + 1}. ${n === 0 ? "Mow every path. Then comes the next." : "A little quicker than the last."}`,
    night: {
      maze: growMaze(own, { half: Math.min(8, 5 + Math.floor(n / 3)), high: Math.min(10, 6 + Math.floor(n / 2)), animals, sheds: 1, sprinklers: garden === "kitchen" ? 1 : 0 }), // prettier-ignore
      goal: { kind: "mow" },
      seed: own,
      pace: Math.min(1.35, 0.94 + n * 0.035),
      rockets: garden === "lawn",
      lives,
      points,
      chain,
      fitted,
    },
  };
}
