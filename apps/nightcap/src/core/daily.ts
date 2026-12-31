/** The night of the day: a street put together from its date. Nobody is offered one that the computer has not brought home itself. */
import { Draft, type HouseLook } from "./build";
import { Chance, seedOf } from "./chance";
import type { Level, P, Way } from "./level";
import { follow } from "./plan";
import { D, type Dream, DREAMS, M } from "./tuning";
import { World } from "./world";

const KINDS = ["drift", "canal", "stair", "cliff", "drop"] as const;
type Kind = (typeof KINDS)[number];
const NEEDS: Readonly<Record<Kind, Dream>> = { drift: "mole", canal: "swimmer", stair: "mason", cliff: "goat", drop: "feather" }; // prettier-ignore
const [WIDE, HIGH] = [128, 72];
const NAMES = [
  ["Three Corners to", "The Long Way to", "Barefoot to", "Round by", "Late Home to", "Moonlight over", "Slippers in", "Fresh Snow on"], // prettier-ignore
  ["Baker's Yard", "Plum Lane", "Rook Street", "the Mill", "Candle Row", "Quince Court", "the Old Pump", "Feather Alley", "Goose Bridge", "Tinker's Gate", "the Tannery", "Pepper Steps"], // prettier-ignore
] as const;

function draft(chance: Chance): Level | null {
  const t = new Draft(WIDE, HIGH);
  const pick = (kind: Kind[]): Kind => chance.one(kind);
  const list: Kind[] = [];
  while (list.length < 3) {
    // Not twice the same: each dream is there once.
    const k = pick(KINDS.filter((x) => !list.includes(x)));
    list.push(k);
  }
  let y = list.includes("drop") ? chance.whole(30, 36) : chance.whole(16, 22);
  let x = 0;
  const plan: string[] = [];
  const look = (): HouseLook => ({ roof: "flat", style: chance.one(["plaster", "timber", "brick"] as const), hue: chance.below(6) }); // prettier-ignore
  const ground = (w: number): void => {
    t.house(x, w, y, look());
    x += w;
  };
  const top = y;
  ground(chance.whole(22, 26));
  list.forEach((kind, i) => {
    const wide = 32;
    const from = x;
    const give = (at: number): void => void plan.push(`${NEEDS[kind]} any r${at} y>${y - 2} y<${y + 3}`); // prettier-ignore
    if (kind === "drift") {
      const w = chance.whole(14, 20);
      const h = chance.whole(12, 20);
      const a = from + 3;
      give(from - 3);
      const shape: P[] = [[a, y], [a + w, y], [a + w - 2, y + h * 0.6], [a + w * 0.6, y + h], [a + w * 0.3, y + h * 0.85], [a + 1, y + h * 0.4]]; // prettier-ignore
      ground(wide - 2);
      t.poly(M.snow, shape);
    } else if (kind === "canal") {
      const w = chance.whole(14, 24);
      give(from - 5);
      t.wall(from, 0, w, y - 12).water(from, y - 12, w, 10);
      x += w;
      ground(wide - w);
    } else if (kind === "stair") {
      const up = chance.whole(7, 11);
      ground(26);
      give(x - up * 2);
      y += up;
      ground(8);
    } else if (kind === "cliff") {
      const up = chance.whole(15, 20);
      ground(8);
      give(x - 4);
      y += up;
      ground(24);
    } else {
      const down = chance.whole(17, 24);
      give(from - 4);
      y -= down;
      if (y < 5) return;
      ground(wide - 2);
    }
    if (i === 2) x = Math.min(x, WIDE);
  });
  if (y < 5 || y > HIGH - 12 || x > WIDE + 4) return null;
  if (x < WIDE) ground(WIDE - x);
  const every = chance.whole(30, 46);
  t.door(chance.whole(4, 7), top, 1, chance.whole(10, 22), every).bed(WIDE - 7, y);
  const { level } = t;
  level.stock = Object.fromEntries(list.map((k) => [NEEDS[k], 1]));
  const spare = chance.one(DREAMS.filter((d) => d !== "giant" && !(d in level.stock)));
  level.stock[spare] = 1;
  level.plan = plan;
  level.par = plan.length;
  return level;
}
/** Left and right change places. */
export function mirror(level: Level): Level {
  const { w, h } = level;
  const cells = new Uint8Array(level.cells.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells[y * w + w - 1 - x] = level.cells[y * w + x]!; // prettier-ignore
  return {
    ...level,
    cells,
    doors: level.doors.map((d) => ({ ...d, x: w - 1 - d.x, dir: -d.dir as Way })),
    beds: level.beds.map((b) => ({ ...b, x: w - 1 - b.x })),
    decor: level.decor.map((d) => (d.kind === "body" ? { ...d, points: d.points.map(([x, y]): P => [w - x, y]).toReversed() } : { ...d, x: w - d.x })), // prettier-ignore
    plan: level.plan.map((o) => o.replace(/ r(\d+)/, (_, n: string) => ` l${w - 1 - Number(n)}`)),
  };
}
const known = new Map<string, Level>();
export function daily(day: string): Level {
  const old = known.get(day);
  if (old) return old;
  const chance = new Chance(seedOf(`nightcap ${day}`));
  for (;;) {
    let level = draft(chance);
    if (!level) continue;
    if (chance.below(2)) level = mirror(level);
    const all = level.doors[0]!.count;
    Object.assign(level, { id: "day", name: `${chance.one(NAMES[0])} ${chance.one(NAMES[1])}`, part: chance.below(5), need: Math.floor(all * 0.8), says: "Tonight's roofs are the same for everybody, until midnight." }); // prettier-ignore
    const world = new World(level);
    follow(world, level.plan, 12_000);
    if (world.home !== all || world.woken > 0 || world.used !== level.par) continue;
    known.set(day, level);
    return level;
  }
}
/** Numbers of the dreams that a level has, in the order in which the bar shows them. */
export const dreamsOf = (level: Level): number[] =>
  DREAMS.filter((d) => (level.stock[d] ?? 0) > 0).map((d) => D[d]);
