/** What one stands on: beds behind bricks, blocks of stone, floors of cast iron, leaves as strong as boards. */
import { breathe, type V3 } from "@vektor/shell";
import type { Ledge, Level, Solid } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { hills } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb, smooth } from "../foes/shape";
import { slab } from "./house";
import { Grown, split } from "./leaf";
import { BACK, DEEP, FRONT, POOL, type Stock } from "./stock";

/** Where the coping ends and the soil begins. */
const EDGE = 0.92;

function bed(model: Model, s: Stock, b: Solid, level: Level, seed: number): void {
  const luck = random(seed);
  const top = b.y + b.h;
  const [x0, x1] = [b.x, b.x + b.w];
  const back = b.y === DEEP ? BACK : -4.6;
  slab(model, s.brick, [x0 + 0.05, x1 - 0.05], [b.y, top - 0.3], [back, FRONT - 0.14]);
  // A course that sticks out under the coping, and one at the foot.
  slab(
    model,
    s.bricks[3]!,
    [x0 + 0.01, x1 - 0.01],
    [top - 0.5, top - 0.3],
    [back, FRONT - 0.05],
    0.03,
  );
  const brick = (cx: number, cz: number, hx: number, hz: number): void =>
    model
      .flat(s.bricks[Math.floor(luck() * 5)]!)
      .box([cx, top - 0.17 - 0.012 * luck(), cz], [hx, 0.17, hz], 0.055);
  const n = Math.round(b.w / 0.56);
  const w = b.w / n;
  for (let i = 0; i < n; i++)
    brick(
      x0 + w * (i + 0.5),
      (EDGE + FRONT + 0.06) / 2 + 0.03 * luck(),
      w / 2 - 0.02,
      (FRONT + 0.06 - EDGE) / 2,
    );
  // Around the corners where the bed ends.
  const joined = (x: number, side: number): boolean =>
    level.solids.some(
      (q) =>
        q !== b &&
        Math.abs((side < 0 ? q.x + q.w : q.x) - x) < 0.01 &&
        q.y + q.h >= top - 0.01 &&
        q.y < top,
    );
  const ends = [-1, 1].filter((side) => !joined(side < 0 ? x0 : x1, side));
  for (const side of ends)
    for (let z = EDGE - 0.28; z > back; z -= 0.56)
      brick(side < 0 ? x0 + 0.37 : x1 - 0.37, z, 0.37, 0.26);
  // Soil that many have trodden, moss where nobody walks.
  const [a, c] = [ends.includes(-1) ? x0 + 0.7 : x0, ends.includes(1) ? x1 - 0.7 : x1];
  const nx = Math.max(4, Math.round((c - a) / 0.5));
  const lay = (zs: readonly number[], rough: number): V3[][] =>
    zs.map((z) =>
      Array.from({ length: nx + 1 }, (_, i): V3 => {
        const x = a + ((c - a) * i) / nx;
        const walk = Math.max(0, Math.min(1, (-1 - z) / 1.6));
        return [
          x,
          top -
            0.035 +
            0.025 * hills(x * 1.3, z * 1.7, 5) +
            walk * rough * (0.5 + hills(x * 0.7, z * 0.6, 8)),
          z,
        ];
      }),
    );
  const zs = [-1.2, -2, -3, -4.4, -6, -8, back].filter((z) => z >= back);
  model.round(s.moss).grid(lay(zs, 0.3));
  model.round(s.soil).grid(lay([EDGE, 0.3, -0.4, -1.2], 0.3));
  // Flat stones to step on.
  for (let x = a + 0.7; x < c - 0.6; x += 1.4 + luck() * 2.6) {
    const [r, z] = [0.26 + 0.24 * luck(), -0.05 + (luck() - 0.5) * 1.1];
    turned(
      model.round(s.slab),
      [x, top, z],
      [
        [-0.06, r * 1.02],
        [-0.005, r],
        [0.012, r * 0.88],
        [0.014, 0],
      ],
      9,
    );
  }
  // Cushions of moss along the kerb and in the joints.
  for (let x = x0 + 0.4; x < x1 - 0.4; x += 0.5 + luck() * 1.5) {
    const r = 0.1 + 0.16 * luck();
    ball(model.round(s.moss), [x, top - 0.05, -1.35 - luck() * 0.5], [r * 1.7, r, r * 1.3], 9);
  }
  // The pipe that keeps their feet warm.
  if (b.w > 5 && b.y === DEEP) {
    const [y, z] = [top - 1.45, FRONT + 0.2];
    model.round(s.pipe).pipe(
      [
        [x0 + 0.5, y, z],
        [x1 - 0.5, y, z],
      ],
      0.24,
      14,
    );
    for (
      let x = x0 + 0.5;
      x < x1;
      x += Math.max(2.4, (b.w - 1) / Math.round((b.w - 1) / 3.8) - 0.001)
    ) {
      model.round(s.pipe).lathe(
        [
          [-0.13, 0.2],
          [-0.13, 0.36],
          [-0.02, 0.37],
          [0.02, 0.37],
          [0.13, 0.36],
          [0.13, 0.2],
        ],
        14,
        [x, y, z],
        "x",
      );
      if (x + 1 < x1)
        slab(
          model,
          s.dark,
          [x + 0.35, x + 0.5],
          [y - 0.55, y - 0.2],
          [FRONT - 0.2, z + 0.14],
          0.03,
        );
    }
  }
}

function stone(model: Model, s: Stock, b: Solid, seed: number): void {
  const luck = random(seed);
  const top = b.y + b.h;
  const mid = b.x + b.w / 2;
  const cap = 0.42;
  slab(model, s.stone, [b.x, b.x + b.w], [top - cap, top], [-1.65, 1.62], 0.07);
  slab(
    model,
    s.grey,
    [b.x + 0.06, b.x + b.w - 0.06],
    [top - cap - 0.18, top - cap],
    [-1.56, 1.52],
    0.05,
  );
  let y = b.y;
  const end = top - cap - 0.18;
  const rows = Math.max(1, Math.round((end - y) / 1.25));
  const h = (end - y) / rows;
  for (let r = 0; r < rows; r++, y += h) {
    const one = b.w < 2.5 && r % 2 === 0;
    const cut = one ? 0 : (r % 2 ? 0.14 : -0.14) * b.w;
    for (const [x0, x1] of one
      ? [[b.x, b.x + b.w]]
      : [
          [b.x, mid + cut],
          [mid + cut, b.x + b.w],
        ])
      slab(
        model,
        luck() < 0.6 ? s.stone : s.grey,
        [x0! + 0.02, x1! - 0.02],
        [y + 0.015, y + h - 0.015],
        [-1.45, 1.4 + 0.05 * luck()],
        0.07,
      );
  }
  for (let i = 0; i < 5; i++) {
    const r = 0.1 + 0.13 * luck();
    ball(
      model.round(s.moss),
      [b.x + 0.2 + luck() * (b.w - 0.4), top - cap + 0.02, 1.52],
      [r * 2, r * 0.7, 0.14],
      8,
    );
  }
}

/** Two slim columns behind the way carry the pier that the door slides into. */
function portal(model: Model, s: Stock, b: Solid): void {
  slab(model, s.white, [b.x - 0.1, b.x + b.w + 0.1], [b.y - 0.02, b.y + 0.36], [-1.7, 1.66], 0.06);
  for (const x of [b.x + 0.35, b.x + b.w - 0.35]) {
    turned(
      model.round(s.white),
      [x, b.y - 6, -1.45],
      [
        [0, 0.34],
        [0.3, 0.34],
        [0.4, 0.2],
        [5.2, 0.17],
        [5.25, 0.27],
        [5.4, 0.27],
        [5.45, 0.18],
        [6, 0.36],
      ],
      14,
    );
    limb(
      model.round(s.white),
      Array.from({ length: 8 }, (_, i): V3 => {
        const a = (i / 7) * (Math.PI / 2);
        return [x, b.y - 1.5 * (1 - Math.sin(a)), -1.45 + 1.7 * (1 - Math.cos(a))];
      }),
      () => 0.07,
      6,
    );
  }
}

const TAU = Math.PI * 2;
const ring = (at: V3, r: number, plane: "x" | "y" | "z", n = 14, part = TAU, from = 0): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = from + (i / n) * part;
    const [c, d] = [Math.cos(a) * r, Math.sin(a) * r];
    return plane === "y"
      ? [at[0] + c, at[1], at[2] + d]
      : plane === "z"
        ? [at[0] + c, at[1] + d, at[2]]
        : [at[0], at[1] + d, at[2] + c];
  });

/** A floor of cast iron: bars and rings one looks through, lace along its front, on columns with scrolls. */
function iron(model: Model, s: Stock, l: Ledge, level: Level): void {
  const [x0, x1] = [l.x, l.x + l.w];
  const [zf, zb] = [1.25, -1.35];
  const y = l.y;
  for (const z of [zf, zb])
    slab(model, s.white, [x0, x1], [y - 0.3, y], [z - 0.11, z + 0.11], 0.03);
  for (const x of [x0 + 0.11, x1 - 0.11])
    slab(model, s.white, [x - 0.11, x + 0.11], [y - 0.3, y], [zb, zf], 0.03);
  const n = Math.round(l.w / 0.86);
  const w = l.w / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5);
    if (i > 0)
      slab(
        model,
        s.white,
        [x - w / 2 - 0.05, x - w / 2 + 0.05],
        [y - 0.13, y - 0.002],
        [zb, zf],
        0.015,
      );
    for (const z of [0.82, 0, -0.82]) {
      limb(model.round(s.white), ring([x, y - 0.04, z], w * 0.42, "y"), () => 0.038, 5);
      for (const a of [0.785, 2.356]) slab4(model, s, [x, y - 0.04, z], a, w * 0.42);
      ball(model.round(s.white), [x, y - 0.035, z], [0.11, 0.035, 0.11], 8);
    }
    for (const z of [0.41, -0.41])
      slab(model, s.white, [x - w / 2, x + w / 2], [y - 0.11, y - 0.004], [z - 0.03, z + 0.03]);
    // Lace: a bow, a smaller one in it, a bead.
    limb(model.round(s.white), ring([x, y - 0.3, zf], w * 0.46, "z", 10, -Math.PI), () => 0.045, 5);
    limb(model.round(s.white), ring([x, y - 0.3, zf], w * 0.24, "z", 8, -Math.PI), () => 0.032, 5);
    ball(
      model.round(s.white),
      [x + w / 2 - (i === n - 1 ? 0.06 : 0), y - 0.4, zf],
      [0.07, 0.12, 0.07],
      8,
    );
    ball(model.round(s.brass), [x, y - 0.33 - w * 0.46, zf], [0.06, 0.08, 0.06], 8);
  }
  for (const x of l.w > 7 ? [x0 + 0.6, (x0 + x1) / 2, x1 - 0.6] : [x0 + 0.6, x1 - 0.6]) {
    const foot = ground(level, x, y - 1, DEEP);
    turned(
      model.round(s.white),
      [x, 0, -1.55],
      [
        [foot, 0.42],
        [foot + 0.25, 0.42],
        [foot + 0.35, 0.3],
        [foot + 0.55, 0.3],
        [foot + 0.65, 0.17],
        [y - 1.7, 0.15],
        [y - 1.65, 0.24],
        [y - 1.5, 0.24],
        [y - 1.45, 0.16],
        [y - 0.5, 0.18],
        [y - 0.3, 0.34],
        [y - 0.12, 0.34],
        [y - 0.1, 0],
      ],
      14,
    );
    const scroll: V3[] = Array.from({ length: 22 }, (_, i): V3 => {
      const t = i / 21;
      if (t < 0.45) {
        const a = (t / 0.45) * (Math.PI / 2);
        return [x, y - 0.36 - 1.15 * (1 - Math.sin(a)), -1.45 + 2.2 * (1 - Math.cos(a))];
      }
      const q = (t - 0.45) / 0.55;
      const r = 0.34 * (1 - 0.75 * q);
      const a = Math.PI / 2 - q * 7.2;
      return [x, y - 0.7 + Math.sin(a) * r, 0.75 + Math.cos(a) * r];
    });
    limb(model.round(s.white), scroll, (t) => 0.075 - 0.03 * t, 6);
    limb(model.round(s.white), ring([x, y - 0.72, -0.92], 0.33, "x"), () => 0.045, 5);
  }
}
function slab4(model: Model, s: Stock, at: V3, turn: number, r: number): void {
  model.flat(s.white).box(at, [r, 0.03, 0.026], 0, turn);
}

/** A leaf that bears an otter: cut into fingers, ribs like beams beneath, on a stalk from below. */
function frond(model: Grown, s: Stock, l: Ledge, level: Level, seed: number): void {
  const luck = random(seed);
  const way = seed % 2 ? 1 : -1;
  const from = way > 0 ? l.x - 0.12 : l.x + l.w + 0.12;
  const long = l.w + 0.24;
  const y = l.y - 0.015;
  split(
    model,
    s.step,
    {
      at: [from, y, 0],
      way: [way, 0, 0],
      face: [0, 1, 0.2],
      long: long / 0.94,
      wide: 1.5,
      droop: 0,
    },
    Math.round(4 + l.w * 0.7),
    1,
  );
  const rib = Array.from({ length: 9 }, (_, i): V3 => [from + (way * long * i) / 8.4, y - 0.05, 0]);
  limb(model.round(s.stalk), rib, (t) => 0.1 - 0.075 * t, 8);
  for (let k = 1; k < 7; k++)
    for (const side of [-1, 1]) {
      const x = from + (way * long * k) / 8;
      limb(
        model.round(s.stalk),
        [
          [x, y - 0.05, 0],
          [x + way * 0.35, y - 0.05 - side * 0.05, side * 0.55],
          [x + way * 0.6, y - 0.03 - side * 0.12, side * 1.0],
        ],
        [0.045, 0.03, 0.008],
        5,
      );
    }
  // Its stalk comes up from behind and bears it near the middle, with a knee where it bends.
  const base = Math.max(DEEP, ground(level, l.x + l.w / 2, l.y - 0.5, POOL - 2));
  const foot: V3 = [l.x + l.w * (0.5 - way * 0.2) + (luck() - 0.5), base - 0.1, -2.1];
  const joint: V3 = [from + way * 0.25, y - 0.08, 0];
  const stem = smooth<V3>(
    [
      foot,
      [foot[0] * 0.8 + joint[0] * 0.2, base + (y - base) * 0.4, -2.2],
      [foot[0] * 0.25 + joint[0] * 0.75, base + (y - base) * 0.8, -1.5],
      [joint[0] - way * 0.12, y - 0.3, -0.45],
      joint,
    ],
    6,
  );
  limb(model.round(s.stalk), stem, (t) => 0.2 - 0.09 * t, 10);
  ball(model.round(s.stalk), joint, [0.17, 0.13, 0.17], 10);
  limb(
    model.round(s.stalk),
    [stem[12]!, [l.x + l.w / 2, y - 0.7, -0.8], [l.x + l.w / 2 + way * 0.2, y - 0.06, -0.05]],
    [0.1, 0.075, 0.06],
    8,
  );
  // Water that stayed.
  for (let i = 0; i < 6; i++) {
    const r = 0.04 + 0.05 * luck();
    ball(
      model.round(s.bead),
      [l.x + 0.4 + luck() * (l.w - 0.8), l.y + r * 0.35, 0.25 + 0.5 * luck()],
      [r, r * 0.6, r],
      10,
    );
  }
}

export async function buildBeds(kit: Kit, level: Level, s: Stock): Promise<void> {
  // In pieces along the way, so that what is out of the picture costs nothing.
  const pieces: Grown[] = [];
  const at = (x: number): Grown => (pieces[Math.floor((x + 12) / 40)] ??= new Grown());
  for (const [i, b] of level.solids.entries()) {
    await breathe();
    const model = at(b.x);
    if (b.stuff === "stone") {
      stone(model, s, b, 90 + i);
      if (level.gates.some((g) => g.x > b.x && g.x < b.x + b.w)) portal(model, s, b);
    } else bed(model, s, b, level, 20 + i);
  }
  level.ledges.forEach((l, i) => {
    if (l.stuff === "iron") iron(at(l.x), s, l, level);
    else frond(at(l.x), s, l, level, 50 + i);
  });
  for (const piece of pieces) {
    if (piece) await kit.settle(piece, true, 42);
  }
}
