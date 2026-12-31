/** Everything in a level that is neither ground nor house nor sleeper: beds, doors, cats, bells, clocks, storks. */
import { Mesher } from "@vektor/shell";
import { Chance, seedOf } from "../core/chance";
import type { Level } from "../core/level";
import { M } from "../core/tuning";
import type { World } from "../core/world";
import { BACK, CELL } from "./ground";
import { type Kit, Model, type Placed, Pool } from "./kit";
import { ball, chimney } from "./town";

const TAU = Math.PI * 2;
const C = CELL;
/** Height of what one stands on in cell row `y`, with the snow on it. */
export const floor = (y: number): number => y * C + 0.06;

/** A small gabled front behind the lane, with an open room in it. */
function dormer(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  half: number,
  high: number,
  wall: number,
  inner: number,
): void {
  // prettier-ignore
  const [z0, z1] = [BACK - 1.5, BACK - 0.05];
  const plaster = kit.of("plaster", wall);
  const warm = kit.of("plaster", inner, { emissive: [0.16, 0.075, 0.022] });
  const wood = kit.of("wood", 0x5b3c2b);
  const f = m.flat(plaster);
  for (const s of [-1, 1]) f.box([x + s * (half + 0.12), y + high / 2 - 0.1, (z0 + z1) / 2], [0.12, high / 2 + 0.1, (z1 - z0) / 2]); // prettier-ignore
  m.flat(warm).box([x, y + high / 2, z0], [half, high / 2 + 0.05, 0.05]);
  m.flat(kit.of("wood", 0x9a6a45)).box([x, y + 0.01, (z0 + z1) / 2], [half, 0.06, (z1 - z0) / 2]);
  const w = half + 0.24;
  const rise = w * 0.8;
  f.prism(
    [
      [-w, 0],
      [w, 0],
      [0, rise],
    ],
    [x, y + high, z1 - 0.12],
    [1, 0, 0],
    [0, 1, 0],
    0.12,
  );
  m.flat(warm).box([x, y + high + 0.02, (z0 + z1) / 2], [half + 0.1, 0.03, (z1 - z0) / 2]);
  // Beams of the front, and a lit crescent in the gable.
  for (const s of [-1, 1]) m.flat(wood).box([x + s * (half + 0.04), y + high / 2, z1 + 0.03], [0.05, high / 2, 0.05]); // prettier-ignore
  m.flat(wood).box([x, y + high + 0.02, z1 + 0.03], [w, 0.06, 0.05]);
  // Roof, with snow.
  for (const s of [-1, 1]) {
    const l = Math.hypot(w + 0.2, rise * (1 + 0.2 / w));
    const [ux, uy] = [(-s * (w + 0.2)) / l, (rise * (1 + 0.2 / w)) / l];
    const at = [x + s * (w + 0.2), y + high - rise * (0.2 / w), (z0 + z1) / 2 + 0.08] as const;
    const plank = (low: number, up: number, mat: number, deep: number, cut = 0): void =>
      m.flat(mat as never).prism([[cut, low], [l, low], [l, up], [cut, up]], at, [ux, uy, 0], [s * uy, -s * ux, 0], (z1 - z0) / 2 + deep); // prettier-ignore
    plank(0, 0.07, kit.of("brick", 0x7d3f3c), 0.12);
    plank(0.07, 0.19, kit.of("snow", 0xe8eeff), 0.16, 0.03);
  }
}
/** A crescent, upright. */
function crescent(m: Mesher, x: number, y: number, z: number, r: number): void {
  const points: [number, number][] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const a = 0.9 + (i / n) * (TAU - 1.8);
    points.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const [cx, cr] = [0.42 * r, 0.81 * r];
  for (let i = 1; i < n; i++) {
    const a = TAU - 1.32 - (i / n) * (TAU - 2.64);
    points.push([cx + Math.cos(a) * cr, Math.sin(a) * cr]);
  }
  const k = points.length;
  for (let i = 0; i < n; i++) {
    const four = [points[i]!, points[i + 1]!, points[(k - i - 1) % k]!, points[(k - i) % k]!];
    m.face(four.map(([a, b]) => [x + a, y + b, z]), [0, 0, 1]); // prettier-ignore
  }
}

export const BED = { wide: 2.3, high: 1.62 } as const;
function placeBeds(kit: Kit, level: Level, m: Model): void {
  for (const b of level.beds) {
    const [x, y] = [(b.x + 0.5) * C, floor(b.y)];
    const small = b.room !== undefined && b.room <= 6;
    dormer(kit, m, x, y, BED.wide / 2, BED.high, 0xf0d9b8, 0xffc98a);
    crescent(m.flat(kit.glow(0xffd98a, 5)), x, y + BED.high + 0.48, BACK + 0.03, 0.24);
    const wood = kit.of("wood", 0x7a4a30);
    const z = BACK - 0.85;
    m.flat(wood).box([x, y + 0.2, z], [0.98, 0.1, 0.5], 0.03);
    for (const s of [-1, 1]) {
      m.flat(wood).box([x + s * 0.98, y + 0.4, z], [0.05, 0.38, 0.52], 0.03);
      ball(m.round(wood), [x + s * 0.98, y + 0.83, z + 0.45], 0.075);
    }
    ball(m.round(kit.of("plain", 0xfff6e8)), [x, y + 0.42, z - 0.22], 0.92, 0.2, 0.25, 18);
    // The quilt hangs over towards us.
    const rows: [number, number, number][][] = [];
    for (let j = 0; j <= 6; j++)
      rows.push(Array.from({ length: 15 }, (_, i): [number, number, number] => {
        const u = -0.94 + (1.88 * i) / 14;
        const t = j / 6;
        const lump = 0.05 * Math.sin(u * 9) ** 2;
        return [x + u, y + (t < 0.6 ? 0.47 + lump + 0.1 * Math.sin(t * 5) : 0.5 - (t - 0.6) * 0.75), z - 0.05 + Math.min(0.62, t * 0.95) + 0.02 * Math.sin(u * 14)]; // prettier-ignore
      })); // prettier-ignore
    m.round(kit.of("patches", small ? 0x7fb0e8 : 0xe8705f)).grid(rows.toReversed());
    // A shelf with a candle.
    m.flat(wood).box([x - 0.7, y + 1.13, BACK - 1.36], [0.24, 0.025, 0.12]);
    m.round(kit.glow(0xffd070, 9)).lathe([[0, 0.02], [0.05, 0.035], [0.13, 0]], 8, [x - 0.7, y + 1.25, BACK - 1.33], "y"); // prettier-ignore
    m.round(kit.paint(0xfff2dc, 0.5)).lathe([[0, 0.045], [0.1, 0.04], [0.1, 0]], 8, [x - 0.7, y + 1.15, BACK - 1.33], "y"); // prettier-ignore
  }
}
function placeDoors(kit: Kit, level: Level, m: Model): void {
  for (const d of level.doors) {
    const [x, y] = [(d.x + 0.5) * C, floor(d.y)];
    dormer(kit, m, x, y, 0.62, 1.55, 0xb9cbe2, 0xff9d55);
    // The door stands open, turned to the wall.
    const wood = kit.of("wood", 0x3f7a78);
    const s = -d.dir;
    m.flat(wood).box([x + s * 0.98, y + 0.76, BACK + 0.03], [0.34, 0.74, 0.03], 0.01);
    for (const k of [0.45, 1.1]) m.flat(kit.paint(0x232838, 0.5)).box([x + s * 0.98, y + k, BACK + 0.07], [0.32, 0.03, 0.012]); // prettier-ignore
    ball(m.round(kit.paint(0xd9a445, 0.3, { metallic: 0.9 })), [x + s * 1.22, y + 0.76, BACK + 0.09], 0.035); // prettier-ignore
    // A lantern over it that says which way they go.
    m.round(kit.glow(0xffb45a, 7)).lathe([[0, 0.05], [0.16, 0.085], [0.18, 0]], 8, [x, y + 1.72, BACK + 0.12], "y"); // prettier-ignore
  }
}

function placeOthers(kit: Kit, level: Level, m: Model, chance: Chance): void {
  const iron = kit.paint(0x2b3043, 0.42, { metallic: 0.7 });
  const wood = kit.of("wood", 0x6a4630);
  const straw = kit.of("thatch", 0xb98f55);
  for (const b of level.bells) {
    const [x, y] = [(b.x + 0.5) * C, (b.y + 0.5) * C];
    let low = b.y;
    while (low > 0 && (level.cells[(low - 1) * level.w + b.x] ?? 6) === 0) low--;
    m.flat(wood).box([x, (low * C + y + 0.75) / 2, BACK - 0.1], [0.07, (y + 0.75 - low * C) / 2, 0.07]); // prettier-ignore
    m.flat(wood).box([x, y + 0.7, (BACK - 0.1) / 2 + 0.05], [0.06, 0.06, -BACK / 2 + 0.15]);
    m.round(iron).pipe(
      [
        [x, y + 0.2, BACK],
        [x, y + 0.64, 0],
      ],
      0.03,
      6,
    );
  }
  for (const c of level.cocks) {
    const [x, y] = [(c.x + 0.5) * C, c.y * C];
    let low = c.y;
    while (low > 0 && (level.cells[(low - 1) * level.w + c.x] ?? 6) === 0) low--;
    m.round(iron).pipe(
      [
        [x, low * C, BACK - 0.4],
        [x, y + 0.2, BACK - 0.4],
      ],
      0.035,
      7,
    );
    for (const [dx, dy] of [[0.42, 0], [-0.42, 0], [0, 0.14], [0, -0.14]] as const) m.round(iron).pipe([[x, y - 0.12 + dy, BACK - 0.4], [x + dx, y - 0.12 + dy, BACK - 0.4]], 0.018, 5); // prettier-ignore
  }
  for (const d of level.draughts) {
    const y = d.y0 * C;
    const [a, b] = [d.x0 * C, (d.x1 + 1) * C];
    for (let x = a + 0.35; x < b; x += 0.72) chimney(kit, m, [x, y - 0.35, BACK - 0.5], chance);
    m.flat(kit.glow(0xff7a35, 1.6)).box([(a + b) / 2, y + 0.075, 0], [(b - a) / 2 - 0.1, 0.012, 0.35]); // prettier-ignore
    for (let x = a + 0.1; x <= b; x += 0.2) m.flat(iron).box([x, y + 0.09, 0], [0.02, 0.02, 0.42]);
    for (const s of [-1, 1]) m.flat(iron).box([(a + b) / 2, y + 0.09, s * 0.42], [(b - a) / 2, 0.025, 0.03]); // prettier-ignore
  }
  for (const l of level.lines) {
    const [ax, ay, bx, by] = [(l.x1 + 0.5) * C, l.y1 * C + 1.42, (l.x2 + 0.5) * C, l.y2 * C + 1.42]; // prettier-ignore
    const path = Array.from({ length: 13 }, (_, i): [number, number, number] => {
      const t = i / 12;
      return [ax + (bx - ax) * t, ay + (by - ay) * t - 0.12 * Math.sin(t * Math.PI), 0];
    });
    m.round(kit.paint(0xf3ead6, 0.8)).pipe(path, 0.022, 6);
    for (const [x, y] of [
      [ax, ay],
      [bx, by],
    ] as const) {
      m.round(iron).pipe(
        [
          [x, y, 0],
          [x, y, BACK],
        ],
        0.025,
        6,
      );
      let low = Math.floor(y / C);
      const cx = Math.floor(x / C);
      while (low > 0 && (level.cells[(low - 1) * level.w + cx] ?? 6) === 0) low--;
      m.flat(wood).box([x, (low * C + y + 0.2) / 2, BACK - 0.05], [0.06, (y + 0.2 - low * C) / 2, 0.06]); // prettier-ignore
    }
  }
  for (const s of level.saws) {
    const [x, y] = [(s.x + 0.5) * C, (s.y + 0.5) * C];
    let low = s.y;
    while (low > 0 && (level.cells[(low - 1) * level.w + s.x] ?? 6) === 0) low--;
    const h = y - low * C;
    m.flat(wood).prism([[-0.24 - h * 0.12, 0], [0.24 + h * 0.12, 0], [0.09, h], [-0.09, h]], [x, low * C, 0], [1, 0, 0], [0, 1, 0], 0.42); // prettier-ignore
    m.round(iron).pipe(
      [
        [x, y, -0.6],
        [x, y, 0.72],
      ],
      0.07,
      10,
    );
  }
  for (const s of level.storks)
    for (const [cx, cy] of [
      [s.x, s.y],
      [s.tx, s.ty],
    ] as const) {
      const [x, y] = [(cx + 0.5) * C, floor(cy)];
      const rows = [[0, 0.5], [0.12, 0.66], [0.22, 0.7], [0.25, 0.58], [0.1, 0.42], [0.08, 0]] as const; // prettier-ignore
      m.round(straw).lathe(rows, 18, [x, y - 0.06, -0.05], "y");
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const [px, pz] = [x + Math.cos(a) * 0.62, -0.05 + Math.sin(a) * 0.62];
        const k = chance.between(0.4, 1);
        m.round(wood).pipe([[px, y + 0.05 + 0.1 * k, pz], [px - Math.sin(a) * 0.4 * k, y + 0.12 + 0.12 * k, pz + Math.cos(a) * 0.4 * k]], 0.018, 5); // prettier-ignore
      }
    }
  for (const h of level.hands) {
    const [x, y, r] = [(h.x + 0.5) * C, (h.y + 0.5) * C, h.len * C];
    const at = [x, y, BACK - 0.5] as const;
    const ring = (from: number, to: number, mat: number, half: number, up = 0): void => {
      const n = 48;
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
        m.flat(mat as never).prism([round(a, from), round(a, to), round(b, to), round(b, from)], [at[0], at[1], at[2] + up], [1, 0, 0], [0, 1, 0], half); // prettier-ignore
      }
    };
    const gold = kit.paint(0xd9a445, 0.35, { metallic: 0.3, emissive: [0.06, 0.035, 0.008] });
    // Only the lower part would hide what lies behind; it is a wheel of brass and milk glass.
    ring(r + 0.06, r + 0.22, gold as never, 0.09);
    ring(r * 0.62, r + 0.06, kit.paint(0xfff0cc, 0.5, { emissive: [0.7, 0.5, 0.26] }) as never, 0.03, -0.05); // prettier-ignore
    ring(r * 0.58, r * 0.62, gold as never, 0.06);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const w = i % 3 === 0 ? 0.075 : 0.035;
      m.flat(kit.paint(0x232849, 0.6)).prism([[-w, r * 0.7], [w, r * 0.7], [w, r * 0.93], [-w, r * 0.93]], [x, y, BACK - 0.5], [s, -c, 0], [c, s, 0], 0.02); // prettier-ignore
    }
    let low = h.y;
    while (low > 0 && (level.cells[(low - 1) * level.w + h.x] ?? 6) === 0) low--;
    m.flat(kit.of("stone", 0x767c94)).box([x, (low * C + y) / 2, BACK - 0.75], [0.32, (y - low * C) / 2, 0.2]); // prettier-ignore
    m.round(gold).lathe([[-0.5, 0], [-0.5, 0.2], [0.7, 0.2], [0.8, 0.12], [0.8, 0]].map(([a, b]) => [a!, b!] as const), 16, [x, y, 0.1], "y"); // prettier-ignore
  }
  // Water: one slab for each row of columns with the same top.
  const { w, cells } = level;
  const top = (x: number): number => {
    for (let y = level.h - 1; y >= 0; y--) if (cells[y * w + x] === M.water) return y + 1;
    return 0;
  };
  for (let x = 0; x < w;) {
    const y = top(x);
    let e = x + 1;
    while (e < w && top(e) === y) e++;
    if (y > 0) {
      let low = y;
      while (low > 0 && cells[(low - 1) * w + x] === M.water) low--;
      const water = kit.paint(0x16486e, 0.08, { emissive: [0.004, 0.02, 0.045] });
      m.flat(water).box([((x + e) / 2) * C, ((y + low) / 2) * C - 0.06, -1.4], [((e - x) / 2) * C, ((y - low) / 2) * C, 2.05]); // prettier-ignore
    }
    x = e;
  }
}

export function placeThings(kit: Kit, level: Level, placed: Placed): void {
  const m = new Model();
  placeBeds(kit, level, m);
  placeDoors(kit, level, m);
  placeOthers(kit, level, m, new Chance(seedOf(level.id) + 31));
  kit.place(m, placed);
}

function catShape(kit: Kit): Model {
  const m = new Model();
  const fur = kit.paint(0x34303f, 0.95);
  const f = m.round(fur);
  ball(f, [0, 0.2, 0], 0.17, 0.19, 0.27, 14);
  ball(f, [0, 0.43, 0.2], 0.14, 0.125, 0.125, 14);
  for (const s of [-1, 1]) {
    f.lathe(
      [
        [0, 0.055],
        [0.12, 0],
      ],
      5,
      [s * 0.085, 0.51, 0.18],
      "y",
    );
    ball(m.round(kit.glow(0xc8f06a, 3.2)), [s * 0.055, 0.45, 0.31], 0.03, 0.035, 0.015, 8);
    ball(f, [s * 0.09, 0.04, 0.2], 0.05, 0.045, 0.08, 8);
  }
  f.pipe(
    [
      [0, 0.1, -0.24],
      [0.16, 0.08, -0.36],
      [0.24, 0.2, -0.38],
      [0.2, 0.36, -0.34],
    ],
    0.04,
    7,
  );
  ball(m.round(kit.paint(0xf0e6e0, 0.95)), [0, 0.24, 0.17], 0.09, 0.1, 0.1, 9);
  ball(m.round(kit.paint(0xe08a92, 0.8)), [0, 0.42, 0.325], 0.018, 0.014, 0.012, 6);
  return m;
}
function bellShape(kit: Kit): Model {
  const m = new Model();
  const brass = kit.paint(0xe0a640, 0.25, { metallic: 0.9, emissive: [0.03, 0.016, 0.003] });
  // Hangs from where it is held.
  m.round(brass).lathe([[-0.55, 0.24], [-0.55, 0.31], [-0.46, 0.27], [-0.3, 0.19], [-0.14, 0.16], [-0.06, 0.1], [-0.03, 0]], 20, [0, 0, 0], "y"); // prettier-ignore
  ball(m.round(kit.paint(0x3a2a20, 0.6)), [0, -0.58, 0], 0.06);
  return m;
}
function cockShape(kit: Kit): Model {
  const m = new Model();
  const gold = kit.paint(0xf0b545, 0.28, { metallic: 0.85, emissive: [0.05, 0.028, 0.006] });
  const outline = [[-0.1, 0.1], [0.12, 0.1], [0.3, 0.28], [0.32, 0.5], [0.44, 0.52], [0.34, 0.6], [0.26, 0.72], [0.16, 0.62], [0.1, 0.42], [-0.12, 0.34], [-0.24, 0.62], [-0.46, 0.68], [-0.56, 0.44], [-0.4, 0.4], [-0.36, 0.22]] as const; // prettier-ignore
  // As a fan around its breast.
  const f = m.flat(gold);
  const mid = [0, 0.3] as const;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    f.prism(
      [
        [p[0], p[1]],
        [q[0], q[1]],
        [mid[0], mid[1]],
      ],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.03,
    );
  });
  ball(m.round(kit.paint(0xd9433a, 0.5)), [0.24, 0.76, 0], 0.07, 0.08, 0.04, 8);
  m.round(gold).pipe(
    [
      [0, -0.1, 0],
      [0, 0.15, 0],
    ],
    0.03,
    6,
  );
  return m;
}
function storkBody(kit: Kit): Model {
  const m = new Model();
  const white = kit.paint(0xf6f4ef, 0.9, { emissive: [0.02, 0.022, 0.03] });
  const red = kit.paint(0xe0573a, 0.5);
  const f = m.round(white);
  ball(f, [0, 0, 0], 0.2, 0.2, 0.42, 16);
  f.pipe(
    [
      [0, 0.05, 0.3],
      [0, 0.22, 0.5],
      [0, 0.42, 0.56],
      [0, 0.5, 0.6],
    ],
    0.065,
    9,
  );
  ball(f, [0, 0.53, 0.63], 0.1, 0.095, 0.12, 12);
  m.round(red).pipe(
    [
      [0, 0.53, 0.72],
      [0, 0.49, 0.9],
      [0, 0.44, 1.12],
    ],
    0.028,
    6,
  );
  m.round(kit.paint(0x20222e, 0.9)).pipe(
    [
      [0, 0.04, -0.3],
      [0, 0, -0.5],
      [0, -0.05, -0.66],
    ],
    0.09,
    8,
  );
  for (const s of [-1, 1]) {
    ball(m.round(kit.paint(0x15161c, 0.3)), [s * 0.085, 0.55, 0.67], 0.018);
    m.round(red).pipe([[s * 0.07, -0.15, -0.1], [s * 0.07, -0.3, -0.4], [s * 0.07, -0.34, -0.75]], 0.018, 5); // prettier-ignore
  }
  return m;
}
function wing(kit: Kit): Model {
  const m = new Model();
  const white = kit.paint(0xf6f4ef, 0.9, { emissive: [0.02, 0.022, 0.03] });
  const black = kit.paint(0x262a38, 0.9);
  // From the shoulder out along x.
  m.flat(white).prism([[0, 0.22], [0.62, 0.25], [0.66, -0.12], [0, -0.26]], [0, 0, 0], [1, 0, 0], [0, 0, 1], 0.03); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const a = i / 5;
    m.flat(black).prism([[0.58, 0.22 - a * 0.34], [1.15 - a * 0.42, 0.14 - a * 0.52], [1.1 - a * 0.42, 0.06 - a * 0.52], [0.58, 0.14 - a * 0.34]], [0, -0.005, 0], [1, 0, 0], [0, 0, 1], 0.02); // prettier-ignore
  }
  return m;
}

/** Seconds of a clock's hand from one quarter to the next. */
const SWING = 24;
export interface Things {
  begin(level: Level): void;
  show(world: World, time: number, alpha: number): void;
}
const model = (fill: (m: Model) => void): Model => {
  const m = new Model();
  fill(m);
  return m;
};
const round = (k: number, r: number): [number, number] => [Math.cos(k) * r, Math.sin(k) * r];
/** A circle towards a square. */
const plump = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.45;
export function createThings(kit: Kit): Things {
  const pillow = (colour: number): Pool =>
    new Pool(kit, model((m) => {
      // One long and one high in the sizes that it is laid in: two cells by one.
      const rows: [number, number, number][][] = [];
      for (let j = 0; j <= 6; j++) {
        const a = (j / 6) * Math.PI - Math.PI / 2;
        rows.push(Array.from({ length: 20 }, (_, i): [number, number, number] => {
          const b = (i / 20) * TAU;
          const flat = plump(Math.cos(a));
          return [plump(Math.sin(b)) * 0.29 * flat, plump(Math.sin(a)) * 0.125 + 0.125, plump(Math.cos(b)) * 0.7 * flat]; // prettier-ignore
        })); // prettier-ignore
      }
      m.round(kit.of("plain", colour)).grid(rows, true);
    }), 60); // prettier-ignore
  const pillows = [pillow(0xffe9ea), pillow(0xf7b7c4), pillow(0xbfd8f6)];
  const glass = new Pool(kit, model((m) => {
    m.flat(kit.paint(0x9fdcff, 0.06, { emissive: [0.05, 0.14, 0.22] })).box([0, 0, -0.1], [0.5, 0.5, 0.8]); // prettier-ignore
    m.flat(kit.paint(0xd9d4cb, 0.6)).box([0, 0.02, 0.72], [0.5, 0.5, 0.04]);
    for (const x of [-0.25, 0.25]) m.flat(kit.paint(0xd9d4cb, 0.6)).box([x, 0.03, -0.1], [0.02, 0.5, 0.8]); // prettier-ignore
  }), 60, false); // prettier-ignore
  const board = new Pool(kit, model((m) => {
    for (let i = 0; i < 5; i++) m.flat(kit.of("wood", i % 2 ? 0x8a6a4a : 0x6d523b)).box([0, 0.02 * (i % 2), -0.68 + i * 0.34], [0.5, 0.42, 0.15]); // prettier-ignore
  }), 60); // prettier-ignore
  const lift = new Pool(kit, model((m) => {
    m.flat(kit.of("wood", 0x9a6a45)).box([0.5, 0, 0], [0.5, 0.11, 0.72], 0.01);
    m.flat(kit.paint(0xd9a445, 0.35, { metallic: 0.8 })).box([0.5, 0, 0.74], [0.5, 0.05, 0.02]);
  }), 8); // prettier-ignore
  const rope = new Pool(kit, model((m) => m.round(kit.paint(0xcbb48a, 0.9)).lathe([[0, 0.025], [1, 0.025]], 6, [0, 0, 0], "y")), 40); // prettier-ignore
  const hand = new Pool(kit, model((m) => {
    m.flat(kit.paint(0x2c3155, 0.4, { metallic: 0.4 })).box([0.5, 0, 0], [0.5, 0.11, 0.6]);
    m.flat(kit.paint(0xd9a445, 0.35, { metallic: 0.3, emissive: [0.06, 0.035, 0.008] })).box([0.5, 0, 0.62], [0.5, 0.12, 0.03]);
  }), 12); // prettier-ignore
  const plank = new Pool(kit, model((m) => {
    m.flat(kit.of("wood", 0xb07a4c)).box([0, 0, 0], [0.5, 0.09, 0.68]);
    m.flat(kit.paint(0xd64f4a, 0.6)).box([0, 0, 0.7], [0.5, 0.05, 0.02]);
  }), 8); // prettier-ignore
  const cat = new Pool(kit, catShape(kit), 12);
  const bell = new Pool(kit, bellShape(kit), 12);
  const cock = new Pool(kit, cockShape(kit), 6);
  const stork = new Pool(kit, storkBody(kit), 6);
  const wings = new Pool(kit, wing(kit), 12);
  const sling = new Pool(kit, model((m) => m.round(kit.of("dots", 0xf3d58c)).lathe([[-0.42, 0], [-0.4, 0.2], [-0.25, 0.36], [0, 0.4], [0.02, 0.36], [-0.2, 0.3]], 14, [0, 0, 0], "y")), 6); // prettier-ignore
  const linen = [0xf4ecdf, 0xf2b8a8, 0xa9c8ee, 0xf3d58c].map((c, k) => new Pool(kit, model((m) => {
    const rows: [number, number, number][][] = [];
    for (let j = 0; j <= 4; j++) rows.push(Array.from({ length: 7 }, (_, i): [number, number, number] => [(i / 6 - 0.5) * 0.62, -j * 0.17, 0.02 * Math.sin(i * 2 + j)])); // prettier-ignore
    const g = m.round(kit.of(k % 2 ? "stripes" : "plain", c));
    g.grid(rows.toReversed());
    g.grid(rows);
  }), 24)); // prettier-ignore
  const ember = new Pool(kit, model((m) => ball(m.round(kit.glow(0xffa050, 3)), [0, 0, 0], 0.035, 0.035, 0.035, 6)), 90, false); // prettier-ignore
  const gleam = new Pool(kit, model((m) => m.flat(kit.glow(0xa9c8ff, 0.7)).box([0, 0, 0], [0.5, 0.008, 0.025])), 80, false); // prettier-ignore
  const pools = [...pillows, glass, board, lift, rope, hand, plank, cat, bell, cock, stork, wings, sling, ...linen, ember, gleam]; // prettier-ignore

  let level!: Level;
  /** Runs of cells that are drawn as one: x, y, length. */
  let laid: number[] = [];
  let panes: number[] = [];
  let boards: number[] = [];
  let waters: number[] = [];
  let seen = -1;
  const runs = (world: World, kind: number, longest: number): number[] => {
    const out: number[] = [];
    const { w, h } = level;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (world.cells[y * w + x] !== kind) continue;
        let n = 1;
        while (n < longest && x + n < w && world.cells[y * w + x + n] === kind) n++;
        out.push(x, y, n);
        x += n - 1;
      }
    return out;
  };
  return {
    begin(next) {
      level = next;
      seen = -1;
      waters = [];
      const { w, h, cells } = level;
      for (let x = 0; x < w; x++)
        for (let y = h - 1; y >= 0; y--)
          if (cells[y * w + x] === M.water) {
            waters.push(x, y + 1);
            break;
          }
    },
    show(world, time, alpha) {
      if (seen !== world.revision) {
        seen = world.revision;
        laid = runs(world, M.pillow, 2);
        panes = runs(world, M.glass, 64);
        boards = runs(world, M.board, 64);
      }
      const now = world.tick + alpha;
      for (let i = 0; i < laid.length; i += 3) {
        const [x, y, n] = [laid[i]!, laid[i + 1]!, laid[i + 2]!];
        kit.put(pillows[(x * 3 + y) % 3]!.take(), (x + n / 2) * C, y * C + 0.02, 0, 0.04 * Math.sin(x * 5 + y), 0, 0, (n / 2) * 0.98, 1.06, 1); // prettier-ignore
      }
      for (const [list, pool] of [[panes, glass], [boards, board]] as const)
        for (let i = 0; i < list.length; i += 3) kit.put(pool.take(), (list[i]! + list[i + 2]! / 2) * C, (list[i + 1]! + 0.5) * C, 0, 0, 0, 0, list[i + 2]! * C, C, 1); // prettier-ignore
      level.lifts.forEach((l, i) => {
        const a = world.liftAt(i);
        // Between two cells it goes as evenly as those on it do.
        const last = world.liftAt(i, Math.max(0, world.tick - l.pace));
        const n = Math.max(Math.abs(l.x2 - l.x1), Math.abs(l.y2 - l.y1));
        const t = world.tick % (2 * (n * l.pace + l.rest));
        const way = n * l.pace;
        const k = t < l.rest + l.pace || t > 2 * l.rest + 2 * way ? 1 : (((t - l.rest) % (way + l.rest)) % l.pace) / l.pace + alpha / l.pace; // prettier-ignore
        const share = Math.min(1, k);
        const [x, y] = [last.x + (a.x - last.x) * share, last.y + (a.y - last.y) * share];
        const [wx, wy] = [x * C, (y + 0.55) * C];
        kit.put(lift.take(), wx, wy, 0, 0, 0, 0, l.w * C, 1, 1);
        const top = level.h * C + 3;
        for (const s of [0.06, 0.94]) for (const z of [-0.6, 0.6]) kit.put(rope.take(), wx + s * l.w * C, wy, z, 0, 0, 0, 1, top - wy, 1); // prettier-ignore
      });
      level.hands.forEach((h) => {
        const q = Math.floor(now / h.every);
        const into = Math.min(1, (now - q * h.every) / SWING);
        // It swings a little over and back.
        const ease = q === 0 ? 1 : 1 - (1 - into) ** 3 * Math.cos(into * 9);
        const a = Math.PI / 2 - (h.at + q - 1 + ease) * (Math.PI / 2);
        const [x, y] = [(h.x + 0.5) * C, (h.y + 0.55) * C];
        kit.put(hand.take(), x, y, 0, 0, 0, a, (h.len + 0.5) * C, 1, 1);
        if (h.both) kit.put(hand.take(), x, y, 0, 0, 0, a + Math.PI, (h.len + 0.5) * C, 1, 1);
      });
      level.saws.forEach((s, i) => {
        const since = world.tilted(i) ? now - world.tilted(i) : 99;
        const t = Math.min(1, since / 14);
        const turn = -world.tilt(i) * Math.atan(0.5) * (1 - 2 * (1 - t) ** 2);
        const l = (2 * s.len + 1) * C * Math.hypot(1, 0.5);
        kit.put(plank.take(), (s.x + 0.5) * C, (s.y + 0.55) * C, 0, 0, 0, turn, l, 1, 1);
      });
      level.cats.forEach((c, i) => {
        const breath = 1 + 0.03 * Math.sin(time * 2.4 + i * 2);
        const [x, y] = [(c.x + 0.5) * C, floor(c.y)];
        if (world.catThere(i))
          kit.put(cat.take(), x, y, 0.25, 0.7 * Math.sin(time * 0.4 + i * 3), 0, 0, 1.15, 1.15 * breath, 1.15); // prettier-ignore
        else {
          // Off and away, in two bounds and a third.
          const t = (now - world.fled(i)) / 60;
          if (t < 1.6) kit.put(cat.take(), x + t * 5, y + 0.9 * Math.abs(Math.sin(t * 5.9)), 0.3 - t * 1.6, Math.PI / 2, -0.4, 0, 1.15); // prettier-ignore
        }
      });
      level.bells.forEach((b, i) => {
        const since = world.rang(i) ? now - world.rang(i) : 1e4;
        const swing = 0.03 * Math.sin(time * 1.3 + i) + 0.8 * Math.exp(-since / 60) * Math.sin(since * 0.16); // prettier-ignore
        kit.put(bell.take(), (b.x + 0.5) * C, (b.y + 0.5) * C + 0.66, 0.1, 0, 0, swing, 1.25);
      });
      level.cocks.forEach((c) => {
        const left = c.every - ((((now - c.at) % c.every) + c.every) % c.every);
        // Before it crows it draws itself up; right after it beats its wings.
        const near = now < c.at ? c.at - now : left;
        const puff = near < 90 ? 1 + 0.25 * (1 - near / 90) + 0.05 * Math.sin(now * 1.2) : 1;
        kit.put(cock.take(), (c.x + 0.5) * C, c.y * C + 0.15, BACK - 0.4, 0.5 * Math.sin(time * 0.5), 0, 0, 1.1 * puff); // prettier-ignore
      });
      level.storks.forEach((s, i) => {
        const { who, since } = world.stork(i);
        const long = Math.round(Math.sqrt((s.tx - s.x) ** 2 + (s.ty - s.y) ** 2) * 4) + 30;
        const t = who < 0 ? 2 : (now - since) / long;
        const flies = t < 2 && now > since;
        const there = t < 1 ? t : 2 - t;
        const p = flies ? there * there * (3 - 2 * there) : 0;
        const height = flies ? Math.sin(Math.min(1, Math.max(0, there)) * Math.PI) : 0;
        const x = (s.x + (s.tx - s.x) * p + 0.5) * C;
        const y = floor(s.y + (s.ty - s.y) * p) + 1.85 + 1.4 * height - (flies ? 0 : 1.05);
        const right = (t < 1 || !flies ? 1 : -1) * Math.sign(s.tx - s.x || 1);
        const yaw = right > 0 ? Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35;
        const beat = flies ? Math.sin(now * 0.2) * 0.75 : 0;
        kit.put(stork.take(), x, y, 0, yaw, 0, 0, 1.15);
        const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
        for (const side of [-1, 1]) {
          // Folded at rest, spread in the air.
          const fold = flies ? 0 : 1.25;
          kit.put(wings.take(), x + cy * side * 0.16 * 1.15, y + 0.08, -sy * side * 0.16 * 1.15, yaw + (side < 0 ? Math.PI : 0) + side * fold, 0, side * beat * (cy >= 0 ? 1 : -1), flies ? 1.25 : 0.85); // prettier-ignore
        }
        if (flies && t < 1) {
          kit.put(sling.take(), x, y - 1.35, 0);
          for (const k of [-0.3, 0.3]) kit.put(rope.take(), x + k, y - 1.35, 0, 0, 0, -k * 0.9, 0.6, 1.3, 0.6); // prettier-ignore
        }
      });
      level.lines.forEach((l, i) => {
        const n = Math.floor(Math.abs(l.x2 - l.x1) / 5);
        for (let k = 1; k < n; k++) {
          if ((k + i) % 3 === 0) continue;
          const t = k / n;
          const x = (l.x1 + (l.x2 - l.x1) * t + 0.5) * C;
          const y = (l.y1 + (l.y2 - l.y1) * t) * C + 1.4 - 0.12 * Math.sin(t * Math.PI);
          kit.put(linen[(k + i) % 4]!.take(), x, y, -0.03, 0, 0.12 * Math.sin(time * 1.5 + k), 0.05 * Math.sin(time * 1.1 + k * 2)); // prettier-ignore
        }
      });
      level.draughts.forEach((d, i) => {
        const [high, wide] = [(d.y1 - d.y0 + 4) * C, (d.x1 - d.x0 + 1) * C];
        for (let k = 0; k < 16; k++) {
          const t = (time * 0.13 + k * 0.618 + i * 0.3) % 1;
          kit.put(ember.take(), d.x0 * C + ((k * 0.377) % 1) * wide + 0.14 * Math.sin(t * 9 + k), d.y0 * C + t * high, -0.5 + ((k * 0.71) % 1), 0, 0, 0, 1.2 * Math.sin(t * Math.PI)); // prettier-ignore
        }
      });
      for (let k = 0; k * 2 < waters.length; k += 3) {
        const [x, y] = [waters[k * 2]!, waters[k * 2 + 1]!];
        for (let j = 0; j < 2; j++) {
          const s = Math.sin(time * 0.8 + k * 1.7 + j * 2.1);
          if (s > 0) kit.put(gleam.take(), (x + 0.5) * C + 0.1 * Math.sin(time * 0.5 + k), y * C - 0.05, 0.45 - j * 0.9 - ((k * 0.37) % 0.4), 0, 0, 0, 0.55 * s); // prettier-ignore
        }
      }
      for (const p of pools) p.rest();
    },
  };
}
