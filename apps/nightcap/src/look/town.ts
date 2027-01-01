/** Houses, the snow on them, the town behind and the stage around it all. */
import { type Batch, type MaterialId } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { Shape } from "@vektor/shell/shape";
import { inside } from "../core/build";
import { Chance, seedOf } from "../core/chance";
import type { Decor, HouseStyle, Level, P } from "../core/level";
import { isSolid } from "../core/tuning";
import { placeCanals } from "./canal";
import { BACK, CELL, DEEP, FRONT } from "./ground";
import { type Kit, Model, type Placed } from "./kit";

type Body = Extract<Decor, { kind: "body" }>;
const PLASTER = [0xe6cfae, 0xd8a79a, 0xc9b9d6, 0xb9ccd0, 0xe0be82, 0xcfc4b4];
const TIMBER = [0xf0e2c8, 0xe8cfb2, 0xdedac8, 0xf0d6c4, 0xe4dcd0, 0xefe0b4];
const BRICK = [0xb0604a, 0x9a4f48, 0xb87456, 0x8f5a58, 0xa85f3e, 0xa06a5e];
export const WARM = [0xffb65a, 0xffc77a, 0xff9f4a, 0xffd89a] as const;

function front(kit: Kit, style: HouseStyle, hue: number): MaterialId {
  if (style === "plaster") return kit.of("plaster", PLASTER[hue % 6]!);
  if (style === "timber") return kit.of("plaster", TIMBER[hue % 6]!);
  if (style === "brick") return kit.of("brick", BRICK[hue % 6]!);
  if (style === "wood") return kit.of("wood", 0x8a6248);
  return kit.of("stone", 0x8b90a4);
}
const bounds = (points: readonly P[]): [number, number, number, number] => {
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/** A window with its bars, a sill with snow on it, sometimes shutters. */
function pane(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
  lit: number,
  chance: Chance,
): void {
  // prettier-ignore
  const glass = lit > 0 ? kit.glow(chance.one(WARM), lit) : kit.paint(0x1c2744, 0.18);
  const wood = kit.paint(0xd9d4cb, 0.6);
  m.flat(glass).box([x, y, z + 0.012], [w / 2, h / 2, 0.012]);
  for (const s of [-1, 1]) {
    m.flat(wood).box([x + (s * w) / 2, y, z + 0.03], [0.035, h / 2 + 0.035, 0.035]);
    m.flat(wood).box([x, y + (s * h) / 2, z + 0.03], [w / 2, 0.035, 0.035]);
  }
  m.flat(wood).box([x, y, z + 0.025], [0.02, h / 2, 0.02]);
  m.flat(wood).box([x, y + h * 0.14, z + 0.025], [w / 2, 0.018, 0.02]);
  m.flat(kit.of("stone", 0xa9acb8)).box([x, y - h / 2 - 0.08, z + 0.07], [w / 2 + 0.09, 0.04, 0.09]); // prettier-ignore
  m.round(kit.of("snow", 0xe4ecff)).pipe([[x - w / 2 - 0.04, y - h / 2 - 0.03, z + 0.09], [x, y - h / 2 - 0.02, z + 0.1], [x + w / 2 + 0.04, y - h / 2 - 0.03, z + 0.09]], 0.045, 6); // prettier-ignore
  if (chance.next() < 0.45) {
    const colour = kit.of("wood", chance.one([0x4e7a78, 0x9c4c42, 0x56698f, 0x6d7c4a]));
    for (const s of [-1, 1]) m.flat(colour).box([x + s * (w * 0.76 + 0.03), y, z + 0.03], [w * 0.24, h / 2 + 0.02, 0.025]); // prettier-ignore
  }
}

function house(
  kit: Kit,
  body: Body,
  level: Level,
  placed: Placed,
  beds: readonly { x: number; y: number }[],
): void {
  // prettier-ignore
  const { points, style, hue, seed } = body;
  const chance = new Chance(seed * 977 + seedOf(level.id));
  const z = body.back ? -4.4 : FRONT;
  const thick = body.back ? 1.8 : FRONT - DEEP;
  const outline = points.map(([x, y]): P => [x * CELL, y * CELL]);
  const shape = new Shape();
  shape.plate(outline, [], [0, 0, z - thick / 2], [1, 0, 0], [0, 1, 0], thick);
  kit.put1(shape.build(), front(kit, style, hue), placed);
  const [x0, y0, x1, y1] = bounds(points);
  const m = new Model();
  const fits = (x: number, y: number, w: number, h: number): boolean =>
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([a, b]) => inside(points, a!, b!)); // prettier-ignore
  const [w, h] = [x1 - x0, y1 - y0];
  if (style === "timber" && h > 6) {
    const beam = kit.of("wood", 0x4a3226);
    const bar = (ax: number, ay: number, bx: number, by: number, r = 0.075): void => {
      const l = Math.hypot(bx - ax, by - ay);
      m.flat(beam).prism([[0, -r], [l, -r], [l, r], [0, r]], [ax, ay, z + 0.02], [(bx - ax) / l, (by - ay) / l, 0], [-(by - ay) / l, (bx - ax) / l, 0], 0.03); // prettier-ignore
    };
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length]!;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dx, dy) || 1;
      // A little inside of the edge.
      const [nx, ny] = [(-dy / l) * 0.075, (dx / l) * 0.075];
      if (l > 0.4) bar(p[0] + nx, p[1] + ny, q[0] + nx, q[1] + ny);
    });
    for (let y = y0 + 8; y < y1 - 3; y += 8) if (fits(x0 + 0.2, y, w - 0.4, 0.3)) bar(x0 * CELL, y * CELL, x1 * CELL, y * CELL); // prettier-ignore
    const bays = Math.max(1, Math.round(w / 7));
    for (let i = 1; i < bays; i++) {
      const x = x0 + (w * i) / bays;
      let top = y1;
      while (top > y0 && !inside(points, x, top - 0.5)) top--;
      bar(x * CELL, y0 * CELL, x * CELL, top * CELL, 0.06);
      if (chance.next() < 0.3 && fits(x - 3, y0 + 1, 3, 6)) bar((x - 3) * CELL, (y0 + 0.4) * CELL, x * CELL, (y0 + 7.6) * CELL, 0.05); // prettier-ignore
    }
  }
  if (style === "wood" && w > 5) {
    const beam = kit.of("wood", 0x5b3f30);
    for (let x = x0 + 0.5; x < x1; x += Math.max(4, w / 5)) m.flat(beam).box([x * CELL, ((y0 + y1) / 2) * CELL, z + 0.03], [0.07, (h / 2) * CELL - 0.02, 0.05]); // prettier-ignore
  }
  if (body.windows && h > 7) {
    const [columns, rows] = [Math.max(1, Math.round((w - 2) / 7.5)), Math.floor((h - 1.5) / 8)];
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c < columns; c++) {
        const [cx, cy] = [x0 + 1 + ((w - 2) * (c + 0.5)) / columns, y0 + 4.4 + r * 8];
        const [ww, hh] = [chance.one([2.4, 2.8, 3.2]), 3.8];
        if (!fits(cx - ww / 2 - 0.9, cy - hh / 2 - 0.6, ww + 1.8, hh + 1.6)) continue;
        if (beds.some((b) => Math.abs(b.x - cx) < 6 && cy > b.y - 2 && cy < b.y + 9)) continue;
        if (chance.next() < 0.1) continue;
        const lit = chance.next() < 0.42 ? chance.between(1.1, 2.4) : 0;
        pane(kit, m, cx * CELL, cy * CELL, ww * CELL, hh * CELL, z, body.back ? lit * 0.5 : lit, chance); // prettier-ignore
      }
  }
  // Whatever hangs over open air goes on behind the lane, down to the ground: one walks through under it.
  if (y0 > 0 && !body.back) {
    const wall = front(kit, style, hue);
    const post = kit.of("wood", 0x5b3f30);
    const under = (x: number): number => {
      let y = y0 - 1;
      while (y >= 0 && !isSolid(level.cells[y * level.w + Math.max(0, Math.min(level.w - 1, x))]!)) y--; // prettier-ignore
      return y + 1;
    };
    for (let x = x0; x < x1;) {
      const y = under(x);
      let e = x + 1;
      while (e < x1 && under(e) === y) e++;
      const taken = [...beds, ...level.doors].some((b) => b.x > x - 5 && b.x < e + 5 && b.y >= y - 2 && b.y < y0); // prettier-ignore
      if (y0 - y >= 2 && !taken) m.flat(wall).box([((x + e) / 2) * CELL, ((y + y0) / 2) * CELL, (DEEP + BACK) / 2 - 0.05], [((e - x) / 2) * CELL, ((y0 - y) / 2) * CELL + 0.02, (BACK - DEEP) / 2 - 0.05]); // prettier-ignore
      x = e;
    }
    // Carved ends of beams under its edge.
    const n = Math.max(2, Math.round(w / 4));
    for (let i = 0; i < n; i++) m.flat(post).box([(x0 + 0.7 + ((w - 1.4) * i) / (n - 1)) * CELL, y0 * CELL - 0.06, 0], [0.07, 0.07, FRONT + 0.1], 0.02); // prettier-ignore
  }
  kit.place(m, placed);
}

const profile = (r: number): [number, number][] => [
  [FRONT - 0.02, -0.12 - 0.07 * r],
  [FRONT + 0.1, -0.09 - 0.05 * r],
  [FRONT + 0.14, 0],
  [FRONT + 0.08, 0.07],
  [FRONT - 0.1, 0.085],
  [BACK + 0.1, 0.09],
  [BACK - 0.25, 0.2 + 0.05 * r],
  [DEEP + 0.2, 0.26 + 0.07 * r],
  [DEEP - 0.05, 0.12],
];
/** Snow on every edge that looks up and that nothing stands on. */
function cover(kit: Kit, level: Level, placed: Placed): void {
  const { w, h, cells, decor } = level;
  const snow = new Mesher();
  const ice = new Mesher();
  const chance = new Chance(seedOf(level.id) + 5);
  const free = (x: number, y: number): boolean => {
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    if (cx < 0 || cx >= w || cy >= h) return true;
    if (cy < 0) return false;
    return cells[cy * w + cx] === 0;
  };
  for (const body of decor) {
    if (body.kind !== "body" || body.back) continue;
    body.points.forEach((p, i) => {
      const q = body.points[(i + 1) % body.points.length]!;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dx, dy);
      // Counter-clockwise: what looks up runs from right to left.
      if (l < 0.5 || -dx / l < 0.35) return;
      const [nx, ny] = [dy / l, -dx / l];
      const n = Math.max(1, Math.round(l / 1.2));
      let rows: [number, number, number][][] = [];
      const end = (): void => {
        if (rows.length > 1) {
          snow.grid(rows.map((r) => r));
          for (const [row, out] of [[rows[0]!, 1], [rows.at(-1)!, -1]] as const) snow.face(row, [out, 0, 0]); // prettier-ignore
        }
        rows = [];
      };
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const [x, y] = [p[0] + dx * t, p[1] + dy * t];
        const seen = (s: number): boolean =>
          free(p[0] + dx * s + nx * 0.5, p[1] + dy * s + ny * 0.5);
        const [before, after] = [k > 0 && seen(t - 0.5 / n), k < n && seen(t + 0.5 / n)];
        if (before || after) {
          const r = chance.next();
          rows.push(profile(r).map(([z, up]) => [x * CELL + nx * up, y * CELL + ny * up, z]));
          if (after && chance.next() < 0.16) {
            const [ax, long] = [(x + dx / n / 2) * CELL, chance.between(0.16, 0.42)];
            const top = (y + dy / n / 2) * CELL - 0.06;
            ice.lathe([[-long, 0.001], [-long * 0.5, 0.018], [0, 0.034]], 5, [ax, top, FRONT + 0.09], "y"); // prettier-ignore
          }
        }
        if (!after) end();
      }
      end();
    });
  }
  if (snow.triangles) kit.put1(snow.build(50), kit.of("snow", 0xe8eeff), placed);
  if (ice.triangles) kit.put1(ice.build(50), kit.paint(0xbfd8ff, 0.12), placed, false);
}

/** Things that stand behind the lane where there is room: firs, chimneys, snowmen, lamps. */
export interface Standing {
  smoke: { x: number; y: number; z: number }[];
  lamps: { x: number; y: number; z: number }[];
}
function furnish(kit: Kit, level: Level, placed: Placed): Standing {
  const { w, h, cells } = level;
  const chance = new Chance(seedOf(level.id) + 9);
  const out: Standing = { smoke: [], lamps: [] };
  const m = new Model();
  const top = (x: number): number => {
    let y = h - 1;
    while (y >= 0 && cells[y * w + x] === 0) y--;
    return y + 1;
  };
  const taken: number[] = [];
  for (const d of level.doors) taken.push(d.x);
  for (const b of level.beds) taken.push(b.x);
  for (const s of level.storks) taken.push(s.x, s.tx);
  for (const c of [...level.cocks, ...level.bells]) taken.push(c.x);
  for (const d of level.draughts) taken.push((d.x0 + d.x1) / 2);
  for (const c of level.hands) for (let k = -c.len; k <= c.len; k += 4) taken.push(c.x + k);
  for (const l of level.lifts) taken.push(l.x1, l.x2, l.x1 + l.w, l.x2 + l.w);
  for (let x = 3; x < w - 3; x += 1 + chance.below(4)) {
    const y = top(x);
    if (y < 1 || y > h - 12 || cells[(y - 1) * w + x] === 9) continue;
    if (Math.abs(top(x - 2) - y) > 1 || Math.abs(top(x + 2) - y) > 1) continue;
    if (taken.some((t) => Math.abs(t - x) < 6)) continue;
    const at: [number, number, number] = [x * CELL, y * CELL + 0.1, -2.2 - chance.next() * 0.4];
    const kind = chance.next();
    const soft = cells[(y - 1) * w + x]! < 6;
    if (kind < 0.36 || soft) fir(kit, m, at, chance.between(0.75, 1.35), chance);
    else if (kind < 0.68) {
      chimney(kit, m, at, chance);
      out.smoke.push({ x: at[0], y: at[1] + 1.35, z: at[2] });
    } else if (kind < 0.8) snowman(kit, m, at);
    else {
      lamp(kit, m, at);
      out.lamps.push({ x: at[0], y: at[1] + 1.75, z: at[2] });
    }
    taken.push(x);
  }
  kit.place(m, placed);
  return out;
}
type At = readonly [number, number, number];
function fir(kit: Kit, m: Model, [x, y, z]: At, s: number, chance: Chance): void {
  m.round(kit.of("wood", 0x4c3a30)).lathe([[0, 0.09 * s], [0.4 * s, 0.07 * s]], 7, [x, y - 0.05, z], "y"); // prettier-ignore
  for (let k = 0; k < 4; k++) {
    const [low, r] = [(0.28 + k * 0.42) * s, (0.62 - k * 0.13) * s];
    const at: At = [x + chance.between(-0.02, 0.02), y + low, z];
    m.round(kit.paint(0x2c5a56, 0.9)).lathe([[0.02, 0], [0, r * 0.95], [0.06 * s, r], [0.6 * s, 0.03]], 11, at, "y"); // prettier-ignore
    m.round(kit.of("snow", 0xdfe8ff)).lathe([[0.09 * s, r * 0.93], [0.15 * s, r * 0.86], [0.68 * s, 0.02], [0.7 * s, 0]], 11, at, "y"); // prettier-ignore
  }
}
export function chimney(kit: Kit, m: Model, [x, y, z]: At, chance: Chance): void {
  const brick = kit.of("brick", chance.one(BRICK));
  m.flat(brick).box([x, y + 0.5, z], [0.27, 0.65, 0.25], 0.02);
  m.flat(kit.of("stone", 0x8b90a4)).box([x, y + 1.18, z], [0.34, 0.06, 0.32], 0.02);
  m.round(kit.of("snow", 0xe8eeff)).lathe([[0, 0.4], [0.07, 0.36], [0.11, 0.2], [0.1, 0]], 12, [x, y + 1.22, z], "y"); // prettier-ignore
}
function snowman(kit: Kit, m: Model, [x, y, z]: At): void {
  const snow = kit.of("snow", 0xeef3ff);
  for (const [up, r] of [[0.26, 0.32], [0.7, 0.24], [1.05, 0.17]] as const) ball(m.round(snow), [x, y + up, z], r); // prettier-ignore
  m.round(kit.paint(0xe07a35, 0.6)).pipe([[x, y + 1.05, z + 0.15], [x + 0.03, y + 1.03, z + 0.36]], 0.03, 6); // prettier-ignore
  for (const s of [-1, 1]) ball(m.round(kit.paint(0x15161c, 0.4)), [x + s * 0.06, y + 1.11, z + 0.15], 0.022); // prettier-ignore
  m.round(kit.paint(0xb5493f, 0.9)).lathe(
    [
      [-0.05, 0.19],
      [0.05, 0.19],
    ],
    12,
    [x, y + 0.9, z],
    "y",
  );
  m.round(kit.paint(0x2b2d3a, 0.8)).lathe([[0, 0.24], [0.03, 0.24], [0.04, 0.15], [0.26, 0.14], [0.27, 0]], 12, [x, y + 1.17, z], "y"); // prettier-ignore
}
export function lamp(kit: Kit, m: Model, [x, y, z]: At): void {
  const iron = kit.paint(0x232838, 0.45, { metallic: 0.6 });
  m.round(iron).lathe([[0, 0.13], [0.08, 0.1], [0.14, 0.04], [1.5, 0.035], [1.56, 0.11]], 8, [x, y - 0.05, z], "y"); // prettier-ignore
  m.round(kit.glow(0xffc878, 9)).lathe([[0, 0.06], [0.24, 0.12], [0.25, 0]], 8, [x, y + 1.53, z], "y"); // prettier-ignore
  m.round(iron).lathe(
    [
      [0, 0.17],
      [0.06, 0.12],
      [0.16, 0.03],
      [0.2, 0],
    ],
    8,
    [x, y + 1.78, z],
    "y",
  );
}
export function ball(m: Mesher, at: At, r: number, ry = r, rz = r, n = 12): void {
  const rows: [number, number, number][][] = [];
  const up = Math.max(5, Math.round(n * 0.6));
  for (let k = 0; k <= up; k++) {
    const a = (k / up) * Math.PI - Math.PI / 2;
    rows.push(Array.from({ length: n }, (_, i) => {
      const b = (i / n) * Math.PI * 2;
      return [at[0] + Math.sin(b) * Math.cos(a) * r, at[1] + Math.sin(a) * ry, at[2] + Math.cos(b) * Math.cos(a) * rz]; // prettier-ignore
    })); // prettier-ignore
  }
  m.grid(rows, true);
}

/** What each part of the town has behind it: colours from near to far, how wide and steep its houses are. */
const BEHIND = [
  { wall: [0x26305b, 0x202a54, 0x1c264f], snow: [0x798ecc, 0x5c70b4, 0x45599c], wide: [3.4, 6], steep: [0.5, 0.75], base: [2, 4, 6] },
  { wall: [0x1f3859, 0x1c3051, 0x182a4b], snow: [0x729ec7, 0x537eaf, 0x3c6193], wide: [2, 3.1], steep: [0.75, 1.15], base: [4.4, 7.4, 11] },
  { wall: [0x302b5c, 0x292655, 0x24224f], snow: [0x8a85ce, 0x6a67b6, 0x504f9c], wide: [2.4, 4.6], steep: [0.4, 0.9], base: [3, 6, 9] },
  { wall: [0x213552, 0x1e2e4b, 0x1a2846], snow: [0x7694bd, 0x5673a1, 0x405b87], wide: [3.6, 6.4], steep: [0.3, 0.45], base: [2.4, 4.6, 6.6] },
  { wall: [0x2b2f60, 0x242a59, 0x1e2552], snow: [0x818bd1, 0x606ab9, 0x48529f], wide: [2.6, 5.2], steep: [0.5, 0.95], base: [4, 8, 12] },
] as const; // prettier-ignore
const shade = (hex: number, k: number): number =>
  [16, 8, 0].reduce((sum, bit) => sum + (Math.min(255, Math.round(((hex >> bit) & 255) * k)) << bit), 0); // prettier-ignore
const FAR = [
  { z: -10, lit: 1.3, size: 1.1 },
  { z: -20, lit: 1, size: 1.25 },
  { z: -34, lit: 0.7, size: 1.6 },
] as const;

/** Roofs behind, each row further off and bluer. */
export function placeBackdrop(kit: Kit, part: number, placed: Placed): void {
  const chance = new Chance(77 + part * 13);
  const look = BEHIND[part]!;
  FAR.forEach(({ z, lit, size }, row) => {
    const m = new Model();
    // Not two next to each other are painted quite the same.
    const walls = [1, 1.35, 0.8].map((k) => kit.paint(shade(look.wall[row]!, k), 1));
    const wall = walls[0]!;
    const beam = kit.paint(shade(look.wall[row]!, part === 0 || part === 2 ? 0.5 : 1.75), 1);
    const white = kit.paint(look.snow[row]!, 1);
    /** How high the land is there: only the hill has some, and the thatchers a little. */
    const land = (x: number): number =>
      part === 2 ? (2.5 + row * 2.6) * (1 + Math.sin(x * 0.11 - 0.6 + row)) : part === 0 && row > 0 ? 2.4 * (1 + Math.sin(x * 0.13 + row * 2)) : 0; // prettier-ignore
    let x = -34 + z * 0.35;
    const end = 66 - z * 0.35;
    while (x < end) {
      const w = chance.between(look.wide[0], look.wide[1]) * size;
      const h = look.base[row]! + land(x + w / 2) + chance.between(-0.5, 1.7) * size;
      const rise = w * chance.between(look.steep[0], look.steep[1]);
      const at: At = [x + w / 2, 0, z];
      const gable = (g: number, up: number, half: number, mat: MaterialId): void =>
        m.flat(mat).prism([[-w / 2 - g, h + up - g * 0.4], [w / 2 + g, h + up - g * 0.4], [0, h + rise + up]], at, [1, 0, 0], [0, 1, 0], half); // prettier-ignore
      const own = walls[chance.below(3)]!;
      m.flat(own).box([x + w / 2, h / 2 - 2, z], [w / 2, h / 2 + 2, 1.4]);
      gable(0, 0, 1.38, own);
      // The snow lies on it as a second, larger roof, behind the wall.
      gable(0.22, 0.26, 1.3, white);
      const smoking = part === 2 ? 0.95 : 0.55;
      for (let k = 0; k < (part === 2 ? 2 : 1); k++) {
        if (chance.next() > smoking) continue;
        const s = chance.next() < 0.5 ? -1 : 1;
        const cx = x + w * (0.5 + s * chance.between(0.14, 0.3));
        const high = rise * 0.55 + (part === 2 ? 0.8 : 0.35) * size;
        m.flat(wall).box([cx, h + rise * 0.3 + high / 2, z - 0.4], [0.2 * size, high / 2 + 0.2, 0.2]); // prettier-ignore
        m.flat(white).box([cx, h + rise * 0.3 + high + 0.22, z - 0.4], [0.26 * size, 0.06 * size, 0.24]); // prettier-ignore
      }
      const cols = Math.floor(w / (1.25 * size));
      const bar = (ax: number, ay: number, bx: number, by: number, r: number): void => {
        const l = Math.hypot(bx - ax, by - ay);
        const [ux, uy] = [(bx - ax) / l, (by - ay) / l];
        m.flat(beam).prism([[0, -r], [l, -r], [l, r], [0, r]], [ax, ay, z + 1.42], [ux, uy, 0], [-uy, ux, 0], 0.02); // prettier-ignore
      };
      const lamplit = (wx: number, wy: number, a: number, b: number, on: boolean): void => {
        m.flat(on ? kit.glow(chance.one(WARM), lit) : kit.paint(shade(look.wall[row]!, 0.42), 0.4)).box([wx, wy, z + 1.41], [a, b, 0.01]); // prettier-ignore
        if (row === 2) return;
        // Bars, a frame and snow on the sill.
        for (const [px, py, rx, ry] of [[0, 0, 0.022, b], [0, b * 0.2, a, 0.02], [0, b, a + 0.05, 0.035], [-a, 0, 0.035, b], [a, 0, 0.035, b]] as const) m.flat(beam).box([wx + px, wy + py, z + 1.44], [rx, ry, 0.02]); // prettier-ignore
        m.flat(white).box([wx, wy - b - 0.05, z + 1.48], [a + 0.1, 0.055, 0.08]);
      };
      const mid = x + w / 2;
      if (row < 2) {
        // What one would see of the carpenter's work: floors, posts, and the truss of the gable.
        for (let r = 0; r < 5; r++) bar(x, h - r * 1.5 * size, x + w, h - r * 1.5 * size, r === 0 ? 0.09 * size : 0.05 * size); // prettier-ignore
        const posts = Math.max(2, cols);
        for (let c = 0; c <= posts; c++) bar(x + 0.05 + ((w - 0.1) * c) / posts, h - 6 * size, x + 0.05 + ((w - 0.1) * c) / posts, h, 0.045 * size); // prettier-ignore
        for (const s of [-1, 1]) {
          bar(mid + s * w * 0.24, h, mid + s * w * 0.24, h + rise * 0.5, 0.045 * size);
          bar(mid + s * w * 0.44, h + 0.05, mid + s * w * 0.24, h + rise * 0.44, 0.04 * size);
        }
        bar(mid - w * 0.24, h + rise * 0.5, mid + w * 0.24, h + rise * 0.5, 0.045 * size);
        const tall = Math.min(0.42 * size, rise * 0.17);
        if (rise > 1.1) {
          lamplit(mid, h + rise * 0.24, tall * 0.75, tall, chance.next() < 0.6);
          if (w > 3.4 * size) for (const s of [-1, 1]) lamplit(mid + s * tall * 1.9, h + rise * 0.24, tall * 0.6, tall * 0.85, chance.next() < 0.3); // prettier-ignore
        }
        // A hoist under the ridge, or a small round light.
        if (chance.next() < 0.5) m.flat(beam).box([mid, h + rise * 0.7, z + 1.75], [0.05 * size, 0.05 * size, 0.4]); // prettier-ignore
        else m.flat(kit.glow(chance.one(WARM), lit * 0.8)).prism(Array.from({ length: 10 }, (_, i): P => [Math.cos((i / 5) * Math.PI) * 0.13 * size, Math.sin((i / 5) * Math.PI) * 0.13 * size]), [mid, h + rise * 0.68, z + 1.41], [1, 0, 0], [0, 1, 0], 0.01); // prettier-ignore
      }
      for (let r = 0; r < (row === 2 ? 6 : 4); r++)
        for (let c = 0; c < cols; c++) {
          const on = chance.next() < 0.34;
          if (!on && (row === 2 || chance.next() < 0.25)) continue;
          lamplit(x + (w * (c + 0.5)) / cols, h - 0.8 * size - r * 1.5 * size, 0.23 * size, 0.33 * size, on); // prettier-ignore
        }
      x += w + chance.between(-0.3, 0.5) + (part === 0 ? 2.2 : 0);
    }
    const spire = (sx: number, w: number, h: number, up: number): void => {
      m.flat(wall).box([sx, h / 2, z - 1.6], [w, h / 2, w]);
      m.flat(white).lathe(
        [
          [0, w * 1.75],
          [up * 0.45, w * 0.8],
          [up, 0],
        ],
        4,
        [sx, h, z - 1.6],
        "y",
      );
      m.flat(kit.glow(0xffc77a, lit * 1.4)).box([sx, h - w * 1.6, z - 1.6 + w], [w * 0.3, w * 0.5, 0.02]); // prettier-ignore
    };
    const firs = (many: number, high: number): void => {
      for (let i = 0; i < many; i++) {
        const fx = chance.between(-30, 62);
        const s = chance.between(0.7, 1.4) * high;
        const y = land(fx) + look.base[row]! * 0.4;
        for (let k = 0; k < 3; k++) {
          m.round(wall).lathe([[0, s * (0.3 - k * 0.07)], [s * 0.45, 0]], 7, [fx, y + s * (0.1 + k * 0.26), z - 1.7], "y"); // prettier-ignore
          m.round(white).lathe([[s * 0.13, s * (0.23 - k * 0.055)], [s * 0.47, 0]], 7, [fx, y + s * (0.1 + k * 0.26), z - 1.75], "y"); // prettier-ignore
        }
      }
    };
    if (part === 0) {
      firs(row === 0 ? 14 : 26, row === 0 ? 4 : 5.5);
      if (row === 1) spire(7, 1.1, 11, 6);
      if (row === 2) m.round(white).pipe(Array.from({ length: 30 }, (_, i): At => [-50 + i * 5, 7 + 4 * Math.sin(i * 0.5), z - 6]), 5, 8); // prettier-ignore
    } else if (part === 1) {
      if (row === 1) spire(35, 0.9, 13.5, 5);
      if (row === 2) spire(4, 1.4, 19, 8);
    } else if (part === 2) firs(8, 3.6);
    else if (part === 3) {
      // Masts and yards; a lighthouse; a crane.
      if (row < 2)
        for (let i = 0; i < 9; i++) {
          const sx = -16 + i * 7.6 + chance.between(-1.5, 1.5);
          const h = chance.between(9, 13) + row * 4;
          m.round(wall).pipe(
            [
              [sx, 0, z - 1.8],
              [sx, h, z - 1.8],
            ],
            0.1 * size,
            6,
          );
          for (const k of [0.55, 0.75, 0.9]) {
            const l = (1.35 - k) * 4.4;
            m.round(wall).pipe(
              [
                [sx - l, h * k, z - 1.8],
                [sx + l, h * k, z - 1.8],
              ],
              0.06 * size,
              5,
            );
            m.round(white).pipe([[sx - l * 0.95, h * k + 0.1, z - 1.8], [sx + l * 0.95, h * k + 0.1, z - 1.8]], 0.08 * size, 5); // prettier-ignore
          }
          for (const s of [-1, 1]) m.round(wall).pipe([[sx, h * 0.93, z - 1.8], [sx + s * 3.2, h * 0.2, z - 1.8]], 0.025, 4); // prettier-ignore
        }
      if (row === 2) {
        const lx = 5;
        m.round(kit.paint(0x8f9cc8, 1)).lathe([[0, 2.1], [18, 1.2], [18.1, 1.7], [18.5, 1.7]], 20, [lx, 0, z - 2], "y"); // prettier-ignore
        for (const y of [4, 10]) m.round(kit.paint(0x8a3f56, 1)).lathe([[y, 2.13 - y * 0.05], [y + 3, 1.98 - y * 0.05]], 20, [lx, 0, z - 2], "y"); // prettier-ignore
        m.round(kit.glow(0xffe6a8, 6)).lathe(
          [
            [18.5, 1],
            [20, 1],
            [20, 0],
          ],
          14,
          [lx, 0, z - 2],
          "y",
        );
        m.round(wall).lathe(
          [
            [20, 1.6],
            [21.6, 0],
          ],
          14,
          [lx, 0, z - 2],
          "y",
        );
      }
    } else if (part === 4) {
      if (row === 1) for (const s of [-1, 1]) spire(8.5 + s * 2.1, 1.05, 15, 6.5);
      if (row === 2) {
        // The tower whose clock is always right, somewhere.
        const [tx, r] = [35, 2.5];
        spire(tx, 2.6, 24, 8);
        const face = m.flat(kit.glow(0xffe0a0, 2.2));
        face.prism(Array.from({ length: 28 }, (_, i): P => [Math.cos((i / 14) * Math.PI) * r * 0.8, Math.sin((i / 14) * Math.PI) * r * 0.8]), [tx, 19.6, z + 1.05], [1, 0, 0], [0, 1, 0], 0.03); // prettier-ignore
        const dark = m.flat(kit.paint(0x1a2148, 1));
        dark.box([tx, 20.2, z + 1.12], [0.1, 0.75, 0.02]);
        dark.box([tx + 0.45, 19.6, z + 1.12], [0.55, 0.1, 0.02]);
      }
    }
    kit.place(m, placed, false);
  });
}
export function placeMoon(kit: Kit): void {
  const moon = new Model();
  moon.round(kit.glow(0xfff2d0, 2.6)).lathe(
    [
      [0, 5.6],
      [0.02, 0],
    ],
    56,
    [0, 0, 0],
    "y",
  );
  kit.put(kit.mover(moon, 1, false), 25, 25, -80, 0, Math.PI / 2);
  const marks = new Model();
  for (const [x, y, r] of [
    [-1.8, 1.6, 1.1],
    [0.6, 2.6, 0.7],
    [1.9, -0.4, 1.3],
    [-0.9, -1.9, 0.8],
    [-3, -0.6, 0.6],
    [0.5, -3.4, 0.6],
  ] as const)
    // prettier-ignore
    marks.round(kit.glow(0xffe2b4, 2)).lathe([[0, r], [0.02, 0]], 26, [x, 0, -y], "y");
  kit.put(kit.mover(marks, 1, false), 25, 25, -79.9, 0, Math.PI / 2);
}

const round = (a: number, r: number): P => [Math.sin(a) * r, Math.cos(a) * r];
const horn = (k: number, r: number): P => round(0.82 - (k / 14) * (Math.PI * 2 - 1.5), r);
const thin = (k: number): number => 1 - 0.55 * Math.sin((k / 14) * Math.PI);
/** Convex pieces of a moon and of a star with five points, for `prism`. */
const crescent = (r: number): P[][] =>
  Array.from({ length: 14 }, (_, i) =>
    [horn(i, r), horn(i, r * thin(i)), horn(i + 1, r * thin(i + 1)), horn(i + 1, r)].filter((_p, k) => (k !== 1 || i > 0) && (k !== 2 || i < 13))); // prettier-ignore
const star = (r: number): P[][] =>
  Array.from({ length: 5 }, (_, i) => {
    const a = (i * Math.PI) / 2.5;
    const [near, half] = [r * 0.42, Math.PI / 5];
    return [[0, 0], round(a - half, near), round(a, r), round(a + half, near)];
  });
/** The little theatre: curtains, a gilded frame, the boards in front with their lamps. */
export function placeStage(kit: Kit, w: number, h: number, placed: Placed): void {
  const [right, top] = [w * CELL, h * CELL];
  const m = new Model();
  const velvet = kit.of("velvet", 0xb52c46, { emissive: [0.018, 0.002, 0.005] });
  const gold = kit.paint(0xd9a445, 0.32, { metallic: 0.35, emissive: [0.05, 0.03, 0.007] });
  const wood = kit.of("wood", 0x5a3526);
  for (const s of [-1, 1]) {
    const edge = s < 0 ? 0.12 : right - 0.12;
    const rows: At[][] = [];
    for (let j = 0; j <= 18; j++) {
      const t = j / 18;
      const y = -0.9 + (top + 3.4) * t;
      // Held together at a third of its height.
      const tie = Math.exp(-(((t - 0.3) / 0.12) ** 2));
      const inner = 0.5 * (1 - tie) + (t > 0.3 ? 0.9 * Math.min(1, (t - 0.3) * 2) : 0.25);
      rows.push(Array.from({ length: 41 }, (_, i): At => {
        const u = i / 40;
        const x = edge + s * (3.4 * u) - s * inner * (1 - u) + s * 0.2;
        return [x, y, FRONT + 0.75 + 0.17 * Math.sin(u * 34 + t * 2) * (1 - 0.5 * tie) + 0.1 * u];
      })); // prettier-ignore
    }
    m.round(velvet).grid(s < 0 ? rows.map((r) => r.toReversed()) : rows);
    m.round(gold).pipe([[edge - s * 0.1, top * 0.3 - 0.4, FRONT + 1.05], [edge + s * 1.6, top * 0.3 - 0.15, FRONT + 1.1], [edge + s * 3.2, top * 0.3 + 0.3, FRONT + 1.05]], 0.07, 8); // prettier-ignore
    const x = edge + s * 3.3;
    m.flat(gold).box([x, top / 2, FRONT + 1.1], [0.32, top / 2 + 3, 0.34], 0.06);
    for (const k of [-0.16, 0.16]) m.round(wood).pipe([[x + k, -1, FRONT + 1.45], [x + k, top + 2, FRONT + 1.45]], 0.07, 8); // prettier-ignore
  }
  // The short curtain on top, in bows.
  const rows: At[][] = [];
  const bows = 9;
  for (let j = 0; j <= 7; j++)
    rows.push(Array.from({ length: bows * 14 + 1 }, (_, i): At => {
      const u = i / 14;
      const hang = 0.95 + 0.62 * Math.sin((u % 1) * Math.PI);
      const x = -3.6 + ((right + 7.2) * i) / (bows * 14);
      return [x, top + 1.75 - hang * (j / 7), FRONT + 1 + 0.09 * Math.sin(i * 0.9 + j * 0.3) + 0.12 * Math.sin((j / 7) * Math.PI)]; // prettier-ignore
    })); // prettier-ignore
  m.round(velvet).grid(rows.toReversed());
  m.round(gold).pipe(rows.at(-1)!, 0.05, 6);
  m.flat(gold).box([right / 2, top + 2.05, FRONT + 1.15], [right / 2 + 3.9, 0.3, 0.36], 0.06);
  // The boards.
  m.flat(kit.of("snow", 0xdbe4ff)).box([right / 2, -0.1, -8], [right / 2 + 20, 0.1, 8 + FRONT + 0.05]); // prettier-ignore
  m.flat(wood).box([right / 2, -2, FRONT + 0.75], [right / 2 + 3.9, 1.97, 0.7], 0.04);
  m.flat(gold).box([right / 2, -0.07, FRONT + 1.42], [right / 2 + 3.9, 0.07, 0.07], 0.02);
  m.flat(gold).box([right / 2, -2.75, FRONT + 1.42], [right / 2 + 3.9, 0.09, 0.09], 0.02);
  // Below it hangs cloth down to the floor: a phone that is held upright sees that far.
  const folds = Array.from({ length: 5 }, (_, j) =>
    Array.from({ length: 321 }, (__, i): At => {
      const x = -3.9 + ((right + 7.8) * i) / 320;
      return [x, -11 + j * 1.8, FRONT + 1.05 + 0.16 * Math.sin(x * 5.2 + j * 0.25)];
    }),
  ); // prettier-ignore
  m.round(velvet).grid(folds);
  const n = Math.round(right / 2.6);
  for (let i = 0; i <= n; i++) {
    const x = (right * i) / n;
    m.round(gold).lathe([[-0.03, 0.2], [0.06, 0.24], [0.2, 0.16], [0.26, 0]], 12, [x, 0, FRONT + 1.2], "y"); // prettier-ignore
    if (i === n) continue;
    // Panels with a moon and stars by turns.
    const [mid, half] = [x + right / n / 2, right / n / 2 - 0.14];
    for (const y of [-0.36, -2.4]) m.flat(gold).box([mid, y, FRONT + 1.46], [half, 0.025, 0.025]);
    for (const s of [-1, 1]) m.flat(gold).box([mid + s * half, -1.38, FRONT + 1.46], [0.025, 1.02, 0.025]); // prettier-ignore
    const shape = i % 2 === 0 ? crescent(0.5) : star(0.44);
    for (const part of shape) m.flat(gold).prism(part.toReversed(), [mid, -1.38, FRONT + 1.46], [1, 0, 0], [0, 1, 0], 0.04); // prettier-ignore
  }
  kit.place(m, placed, false);
}

export function placeTown(kit: Kit, level: Level, placed: Placed): Standing {
  for (const d of level.decor) if (d.kind === "body") house(kit, d, level, placed, level.beds);
  cover(kit, level, placed);
  const standing = furnish(kit, level, placed);
  placeCanals(kit, level, placed, standing.lamps);
  return standing;
}
export const none = (): Placed => ({ batches: [] as Batch[], meshes: [] });
