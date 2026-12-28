/** What one stands on: snow on masonry, blocks of ice from the lake, logs, slides; and the square behind. */
import { breathe, type V3 } from "@vektor/shell";
import type { Level, Ramp, Solid } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice, hills } from "../../look/noise";
import {
  BACK,
  blanket,
  FOOT,
  fringe,
  FRONT,
  pad,
  type Palette,
  slab,
  squareAt,
  TAU,
  X,
  Y,
} from "./plan";

/** How far down one looks. */
const SEEN = 9;

/** Courses of dressed stone below `top(x)`, snow on those that stand out. */
function masonry(
  m: Model,
  p: Palette,
  [x0, x1]: readonly [number, number],
  top: (x: number) => number,
  low: number,
  seed: number,
  back = BACK,
): void {
  const r = dice(seed + 77);
  const high = Math.max(top(x0), top(x1));
  const base = Math.max(low, Math.min(top(x0), top(x1)) - SEEN);
  const outline: [number, number][] = [
    [x0 + 0.06, base],
    [x1 - 0.06, base],
    [x1 - 0.06, top(x1) - 0.1],
    [x0 + 0.06, top(x0) - 0.1],
  ];
  m.flat(p.mortar).prism(
    outline,
    [0, 0, (FRONT - 0.12 + back) / 2],
    X,
    Y,
    (FRONT - 0.12 - back) / 2,
  );
  const h = 0.92;
  for (let j = 0; high - 0.28 - j * h > base; j++) {
    let x = x0;
    let first = true;
    while (x < x1 - 0.01) {
      let w = first && j % 2 ? r(0.7, 1.1) : r(1.2, 2.5);
      if (x1 - x - w < 0.8) w = x1 - x;
      const y1 = high - 0.28 - j * h;
      const limit = Math.min(top(x), top(x + w)) - 0.12;
      const y = Math.min(y1, limit);
      if (y - (y1 - h) > 0.18) {
        const out = FRONT + r(-0.07, 0.07);
        const kind = p.stone[Math.floor(r(0, 4))]!;
        slab(
          m,
          kind,
          [x + 0.03, x + w - 0.03],
          [y1 - h + 0.03, y - 0.02],
          [FRONT - 0.7, out],
          0.075,
        );
        // The ends, where one looks into a gap.
        if (j > 0 && r() < 0.3)
          pad(
            m,
            p,
            [x + w * r(0.3, 0.7), y1 - 0.05, out + 0.02],
            w * r(0.2, 0.42),
            0.12,
            r(0.1, 0.17),
            x,
          );
      }
      x += w;
      first = false;
    }
    for (const e of [x0, x1]) {
      const y1 = Math.min(high - 0.28 - j * h, top(e) - 0.12);
      if (y1 - (high - 0.28 - (j + 1) * h) < 0.2) continue;
      for (let z = FRONT - 0.72; z > back + 0.4;) {
        const d = r(1.1, 1.9);
        slab(
          m,
          p.stone[Math.floor(r(0, 4))]!,
          e === x0 ? [x0 - 0.02, x0 + 0.3] : [x1 - 0.3, x1 + 0.02],
          [high - 0.28 - (j + 1) * h + 0.03, y1 - 0.02],
          [Math.max(back, z - d + 0.03), z - 0.03],
          0.06,
        );
        z -= d;
      }
    }
  }
}

/** Blocks that were sawn out of the lake, their joints white with frost, the top one polished sheet. */
function iceBlocks(
  m: Model,
  p: Palette,
  [x0, x1]: readonly [number, number],
  top: (x: number) => number,
  open: readonly [boolean, boolean],
  seed: number,
): void {
  const r = dice(seed + 5);
  const low = Math.max(FOOT, Math.min(top(x0), top(x1)) - SEEN);
  const sheet = 0.42;
  const outline = (d: number, e: number): [number, number][] => [
    [x0 + e, low],
    [x1 - e, low],
    [x1 - e, top(x1) - d],
    [x0 + e, top(x0) - d],
  ];
  m.flat(p.rime).prism(
    outline(sheet - 0.02, 0.1),
    [0, 0, (FRONT - 0.16 + BACK) / 2],
    X,
    Y,
    (FRONT - 0.16 - BACK) / 2,
  );
  // The sheet one slides on: its top is one plane, its front edge rounded.
  const bulge: readonly (readonly [number, number])[] = [
    [-sheet, 0.02],
    [-sheet + 0.07, 0.13],
    [-0.12, 0.16],
    [-0.035, 0.11],
    [0, 0.0],
    [0, -1.5],
    [0, FRONT * -1 + BACK * 0.5],
    [0, BACK - FRONT],
  ];
  const n = Math.max(2, Math.round((x1 - x0) / 1.2));
  const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
  m.round(p.iceTop).grid(
    bulge.map(([y, z], k) =>
      xs.map((x, i): V3 => {
        const s = i === 0 && open[0] ? -1 : i === n && open[1] ? 1 : 0;
        const wave = k < 4 ? 0.03 * hills(x * 0.7, seed, 4) : 0;
        return [x + s * 0.1 * Math.max(0, 1 - k * 0.12), top(x) + y, FRONT + z + wave];
      }),
    ),
    false,
  );
  for (const [x, s] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    m.flat(p.ice).face(
      [
        [x + s * 0.08, top(x) - sheet, FRONT + 0.02],
        [x + s * 0.08, top(x) - 0.01, FRONT + 0.05],
        [x + s * 0.08, top(x) - 0.01, BACK],
        [x + s * 0.08, top(x) - sheet, BACK],
      ],
      [s, 0, 0],
    );
  const h = 1.75;
  const high = Math.max(top(x0), top(x1)) - sheet;
  for (let j = 0; high - j * h > low; j++) {
    let x = x0;
    while (x < x1 - 0.01) {
      let w = r(2.1, 3.6);
      if (j % 2 && x === x0) w *= 0.6;
      if (x1 - x - w < 1.1) w = x1 - x;
      const [y0, y1] = [high - (j + 1) * h, high - j * h];
      const cap = (q: number): number => Math.min(y1, top(q) - sheet) - 0.03;
      const out = r(-0.06, 0.05);
      if (Math.max(cap(x), cap(x + w)) > y0 + 0.15) {
        const [a, b] = [x + 0.035, x + w - 0.035];
        const f = FRONT + out;
        const [ya, yb] = [Math.max(cap(a), y0 + 0.05), Math.max(cap(b), y0 + 0.05)];
        const kind = r() < 0.7 ? p.ice : p.iceDark;
        const e = 0.09;
        const m1 = m.flat(kind);
        const front: V3[] = [
          [a + e, y0 + 0.035 + e, f],
          [b - e, y0 + 0.035 + e, f],
          [b - e, yb - e, f],
          [a + e, ya - e, f],
        ];
        const rim: V3[] = [
          [a, y0 + 0.035, f - e],
          [b, y0 + 0.035, f - e],
          [b, yb, f - e],
          [a, ya, f - e],
        ];
        m1.face(front, [0, 0, 1]);
        for (let k = 0; k < 4; k++) {
          const q = (k + 1) % 4;
          m1.face([rim[k]!, rim[q]!, front[q]!, front[k]!], [0, 0, 1]);
        }
        for (const [q, s, y] of [
          [a, -1, ya],
          [b, 1, yb],
        ] as const)
          m1.face(
            [
              [q, y0 + 0.035, f - e],
              [q, y, f - e],
              [q, y, x === x0 || x + w >= x1 - 0.01 ? BACK : FRONT - 0.5],
              [q, y0 + 0.035, x === x0 || x + w >= x1 - 0.01 ? BACK : FRONT - 0.5],
            ],
            [s, 0, 0],
          );
      }
      x += w;
    }
  }
  // Drips froze under the edge.
  if (seed >= 0)
    for (let x = x0; x < x1 - 1; x += 3)
      if (r() < 0.75)
        fringe(
          m,
          p,
          [x, top(x) - sheet, FRONT + 0.06],
          [Math.min(x1, x + 3), top(Math.min(x1, x + 3)) - sheet, FRONT + 0.06],
          seed + x,
          0.55,
          0.4,
        );
  // Snow that was swept to the back.
  blanket(
    m,
    p.snow,
    [x0 + (open[0] ? 0.1 : 0), x1 - (open[1] ? 0.1 : 0)],
    (x) => top(x) + 0.12,
    [BACK, -2.2],
    {
      deep: 0.2,
      bank: 0.32,
      lip: 0.22,
      open,
      seed: seed + 3,
    },
  );
}

/** Firewood: logs with their ends to us, snow on top. */
function logs(m: Model, p: Palette, s: Solid): void {
  const r = dice(31);
  const [x0, x1, top] = [s.x, s.x + s.w, s.y + s.h];
  const q = s.w / 6;
  const rows = Math.round((s.h - 0.25 - q * 2) / (q * 1.72)) + 1;
  const up = (s.h - 0.25 - q * 2) / (rows - 1);
  for (let j = 0; j < rows; j++) {
    const n = j % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const at: V3 = [x0 + q * (2 * i + (j % 2 ? 2 : 1)), s.y + q + j * up, 0];
      const [a, b, k] = [BACK + 1 + r(0, 0.3), FRONT - 0.15 + r(-0.12, 0.16), q * r(0.94, 1.02)];
      const ring = (rad: number, z: number, seed: number): V3[] =>
        Array.from({ length: 20 }, (_, t): V3 => {
          const c = (t / 20) * TAU;
          const w = rad * (1 + 0.035 * Math.sin(c * 5 + seed) + 0.02 * Math.sin(c * 11 + seed * 2));
          return [at[0] + Math.cos(c) * w, at[1] + Math.sin(c) * w, z];
        });
      const g = i * 2 + j * 3;
      m.round(p.bark).grid(
        [ring(k, a, g), ring(k, (a + b) / 2, g), ring(k, b, g), ring(k * 0.9, b + 0.02, g)],
        true,
      );
      m.round(p.cut).grid(
        [ring(k * 0.9, b + 0.02, g), ring(k * 0.5, b + 0.03, g), ring(0.01, b + 0.03, g)],
        true,
      );
      for (const t of [0.72, 0.5, 0.3, 0.14])
        m.round(p.dark).grid([ring(k * t, b + 0.034, g), ring(k * t - 0.014, b + 0.036, g)], true);
      if (i !== 1 && j % 2 === 0)
        pad(m, p, [at[0], at[1] + k * 0.93, b - 0.2], k * 0.5, 0.35, 0.12, g);
    }
    if (j % 2)
      for (const x of [x0 + q * 0.42, x1 - q * 0.42])
        slab(
          m,
          p.dark,
          [x - q * 0.4, x + q * 0.4],
          [s.y + q * 0.6 + j * up, s.y + q * 1.4 + j * up],
          [-2.4, 1.2],
          0.05,
        );
  }
  blanket(m, p.snow, [x0, x1], () => top, [BACK + 1, FRONT - 0.1], {
    deep: 0.36,
    bank: 0.15,
    seed: 8,
    lip: 0.26,
  });
}

/** The gatehouse: its wall hangs over the gate; behind the way it stands on the ground. */
function gatehouse(m: Model, p: Palette, s: Solid, floor: number): void {
  const [x0, x1] = [s.x, s.x + s.w];
  const top = s.y + 9;
  masonry(m, p, [x0, x1], () => top, s.y + 0.5, 91);
  slab(m, p.mortar, [x0 + 0.02, x1 - 0.02], [floor, s.y + 0.6], [BACK, -1.75]);
  const r = dice(7);
  // Wedge stones along its lower edge, legs beside them.
  const n = 3;
  for (let i = 0; i < n; i++)
    slab(
      m,
      p.stone[i]!,
      [x0 + (s.w / n) * i + 0.02, x0 + (s.w / n) * (i + 1) - 0.02],
      [s.y, s.y + 0.62 + (i === 1 ? 0.2 : 0)],
      [-1.75, FRONT + 0.14],
      0.07,
    );
  for (let y = floor; y < s.y; y += 0.95)
    for (let i = 0; i < 2; i++) {
      const cut = r(0.4, 0.6) * s.w;
      slab(
        m,
        p.stone[Math.floor(r(0, 4))]!,
        i ? [x0 + cut + 0.02, x1] : [x0, x0 + cut - 0.02],
        [y + 0.02, Math.min(s.y, y + 0.95) - 0.02],
        [-2.2, -1.62 + r(0, 0.08)],
        0.06,
      );
    }
  fringe(
    m,
    p,
    [x0 + 0.1, s.y + 0.02, FRONT + 0.05],
    [x1 - 0.1, s.y + 0.02, FRONT + 0.05],
    5,
    0.75,
    0.24,
  );
  // A narrow window with a light in it, a shelf of snow.
  const [x, y] = [(x0 + x1) / 2, s.y + 2.6];
  slab(m, p.pane, [x - 0.32, x + 0.32], [y, y + 1.4], [FRONT + 0.05, FRONT + 0.09]);
  for (const a of [-1, 1])
    slab(
      m,
      p.stone[2]!,
      [x + a * 0.44 - 0.12, x + a * 0.44 + 0.12],
      [y - 0.1, y + 1.6],
      [FRONT, FRONT + 0.2],
      0.04,
    );
  slab(m, p.stone[2]!, [x - 0.62, x + 0.62], [y + 1.45, y + 1.75], [FRONT, FRONT + 0.24], 0.05);
  slab(m, p.stone[2]!, [x - 0.66, x + 0.66], [y - 0.24, y - 0.02], [FRONT, FRONT + 0.34], 0.05);
  slab(m, p.iron, [x - 0.03, x + 0.03], [y, y + 1.4], [FRONT + 0.08, FRONT + 0.13]);
  for (const d of [0.45, 0.95])
    slab(m, p.iron, [x - 0.32, x + 0.32], [y + d, y + d + 0.05], [FRONT + 0.08, FRONT + 0.13]);
  pad(m, p, [x, y - 0.04, FRONT + 0.18], 0.6, 0.18, 0.16, 2);
}

const line =
  (r: Ramp) =>
  (x: number): number =>
    r.y0 + ((r.y1 - r.y0) * (x - r.x)) / r.w;

/** The square in front of the town, and the wall that holds it, deep down where the way has gaps. */
async function square(kit: Kit, level: Level, p: Palette): Promise<void> {
  const m = new Model();
  const [x0, x1, step] = [-130, 400, 2.4];
  const n = Math.round((x1 - x0) / step);
  const zs = [
    -4.3, -5.2, -6.5, -8, -10, -12.5, -15.5, -19, -23, -28, -34, -42, -52, -66, -86, -115, -160,
  ];
  const xs = Array.from({ length: n + 1 }, (_, i) => x0 + i * step);
  m.round(p.field).grid(zs.map((z) => xs.map((x): V3 => [x, squareAt(level, x, z), z])));
  // Its edge: snow that rolls over a wall.
  m.round(p.snow).grid([
    xs.map((x): V3 => [x, squareAt(level, x, -4.3) - 0.6, -4.25]),
    xs.map((x): V3 => [x, squareAt(level, x, -4.3) - 0.25, -4 + 0.1 * hills(x, 1, 6)]),
    xs.map((x): V3 => [x, squareAt(level, x, -4.3), -4.3]),
  ]);
  // The wall itself, dark behind its stones.
  m.round(p.mortar).grid(
    [-20, -8, -0.3].map((d, k) =>
      xs.map((x): V3 => [x, k === 0 ? d : squareAt(level, x, -4.3) + d, -4.62]),
    ),
  );
  await kit.settle(m, false);
  const wall = new Model();
  const r = dice(64);
  for (let x = -14; x < 272;) {
    const w = r(1.5, 2.8);
    // Only where something is open.
    const shut =
      level.solids.some(
        (s) =>
          s.y === FOOT &&
          x > s.x + 1 &&
          x + w < s.x + s.w - 1 &&
          s.y + s.h >= squareAt(level, x, -4.3),
      ) || level.ramps.some((q) => x > q.x + 1 && x + w < q.x + q.w - 1);
    const y = Math.min(squareAt(level, x, -4.3), squareAt(level, x + w + 0.6, -4.3)) - 0.42;
    if (!shut)
      for (let j = 0; j < 9; j++)
        slab(
          wall,
          p.stone[Math.floor(r(0, 4))]!,
          [x + (j % 2) * 0.6 + 0.03, x + (j % 2) * 0.6 + w - 0.03],
          [y - (j + 1) * 1.05 + 0.03, y - j * 1.05 - 0.03],
          [-5.2, -4.4 + r(-0.06, 0.08)],
          0.08,
        );
    x += w;
  }
  // The brook under the way, frozen.
  slab(wall, p.iceDark, [-20, 280], [-8.4, -8.2], [-4.7, 6]);
  await kit.settle(wall);
}

export async function buildGround(
  kit: Kit,
  level: Level,
  p: Palette,
  at: (x: number) => Model,
): Promise<void> {
  /** Whether nothing that is as high stands against a place. */
  const free = (x: number, y: number, side: number): boolean =>
    !level.solids.some(
      (s) => Math.abs((side < 0 ? s.x + s.w : s.x) - x) < 0.05 && s.y + s.h >= y - 0.05 && s.y < y,
    ) &&
    !level.ramps.some(
      (q) =>
        Math.abs((side < 0 ? q.x + q.w : q.x) - x) < 0.05 && (side < 0 ? q.y1 : q.y0) >= y - 0.05,
    );
  level.solids.forEach((s, i) => {
    const m = at(s.x + s.w / 2);
    const [x0, x1, top] = [s.x, s.x + s.w, s.y + s.h];
    const open = [free(x0, top, -1), free(x1, top, 1)] as const;
    if (s.stuff === "ice") return iceBlocks(m, p, [x0, x1], () => top, open, i * 7);
    if (s.stuff === "log") return logs(m, p, s);
    if (s.stuff === "stone" && s.y > 5) return gatehouse(m, p, s, 6);
    masonry(m, p, [x0, x1], () => top - 0.1, s.y, i * 13);
    blanket(m, p.snow, [x0, x1], () => top, [BACK, FRONT + 0.02], { open, seed: i + 1, deep: 0.5 });
    for (let x = x0 + 0.6; x < x1 - 1.4; x += 2.6)
      if (hills(x * 0.7, 2, i) > 0)
        fringe(
          m,
          p,
          [x, top - 0.46, FRONT + 0.17],
          [x + 1.6, top - 0.46, FRONT + 0.17],
          i * 9 + x,
          0.5,
          0.32,
        );
  });
  await breathe();
  level.ramps.forEach((q, i) => {
    const m = at(q.x + q.w / 2);
    const ends = [q.x, q.x + q.w] as const;
    const f = line(q);
    if (q.stuff === "ice") {
      iceBlocks(m, p, ends, f, [false, false], 40 + i * 9);
      return;
    }
    masonry(m, p, ends, (x) => f(x) - 0.1, q.base, 50 + i * 9);
    blanket(m, p.snow, ends, f, [BACK, FRONT + 0.02], {
      open: [false, free(ends[1], q.y1, 1)],
      seed: 60 + i,
      deep: 0.5,
    });
  });
  // Where the snowballs come from: a heap that children rolled.
  for (const f of level.foes) {
    if (f.kind !== "snowball") continue;
    const r = dice(Math.round(f.x));
    const m = at(f.x);
    for (const [dx, dy, dz, q] of [
      [-0.9, 0.5, -1.9, 0.62],
      [0.4, 0.45, -2.1, 0.56],
      [-0.3, 1.25, -2, 0.5],
      [-1.9, 0.36, -1.7, 0.42],
    ] as const) {
      const off = r(0, 9);
      ball(m.round(p.snow), [f.x + dx, f.y + dy, dz], [q, q * 0.96, q], 20, 1, ([x, y, z]) => {
        const k = 1 + 0.07 * hills(x * 5 + off, y * 5 + z * 3, 2);
        return [x * k, y * k, z * k];
      });
    }
  }
  await breathe();
  await square(kit, level, p);
}
