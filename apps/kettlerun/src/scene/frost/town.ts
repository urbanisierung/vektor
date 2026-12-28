/** The old town: half-timbered houses under snow, a church, a great fir with lights, a carousel, people far off, white hills. */
import { breathe, type V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice, hills } from "../../look/noise";
import { limb, spike } from "../foes/shape";
import { horse } from "./goods";
import { type Palette, paperStar, slab, squareAt, TAU, X, Y } from "./plan";

const SKY = [0.04, 0.11, 0.34] as const;
const PITCH = 1.25;
/** A house with its gable to us: `w` wide, `d` deep, its eaves at `e`. */
function house(p: Palette, w: number, d: number, e: number, seed: number, fine: boolean): Model {
  const m = new Model();
  const r = dice(seed);
  const plaster = m.flat(p.plaster[seed % p.plaster.length]!);
  const half = w / 2;
  const top = e + half * PITCH;
  plaster.prism(
    [
      [-half, -6],
      [half, -6],
      [half, e],
      [0, top],
      [-half, e],
    ],
    [0, 0, 0],
    X,
    Y,
    d / 2,
  );
  const f = d / 2;
  const plank = (a: readonly [number, number], b: readonly [number, number], q = 0.22): void => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    m.flat(p.beam).prism(
      [
        [0, -q],
        [l, -q],
        [l, q],
        [0, q],
      ],
      [a[0], a[1], f + 0.05],
      [dx / l, dy / l, 0],
      [-dy / l, dx / l, 0],
      0.09,
    );
  };
  const floors = Math.max(2, Math.round(e / 4.6));
  const h = e / floors;
  for (let j = 0; j <= floors; j++) plank([-half, j * h], [half, j * h], 0.27);
  const n = Math.max(2, Math.round(w / 3.4));
  const cell = w / n;
  const pane = (x: number, y: number, a: number, b: number): void => {
    const lit = r();
    slab(m, p.beam, [x - a - 0.18, x + a + 0.18], [y - b - 0.18, y + b + 0.18], [f, f + 0.1]);
    slab(
      m,
      lit < 0.55 ? p.pane : lit < 0.75 ? p.dimpane : p.black,
      [x - a, x + a],
      [y - b, y + b],
      [f + 0.08, f + 0.13],
    );
    if (!fine) return;
    slab(m, p.pale, [x - 0.05, x + 0.05], [y - b, y + b], [f + 0.12, f + 0.17]);
    slab(m, p.pale, [x - a, x + a], [y + b * 0.2, y + b * 0.2 + 0.09], [f + 0.12, f + 0.17]);
    // Shutters, a sill with snow.
    for (const s of [-1, 1])
      slab(
        m,
        seed % 2 ? p.enamelGreen : p.felt,
        [x + s * (a + 0.45) - 0.3, x + s * (a + 0.45) + 0.3],
        [y - b, y + b],
        [f + 0.05, f + 0.16],
      );
    slab(m, p.snow, [x - a - 0.3, x + a + 0.3], [y - b - 0.2, y - b + 0.08], [f, f + 0.42], 0.08);
  };
  for (let j = 0; j < floors; j++)
    for (let i = 0; i < n; i++) {
      const [x0, y0] = [-half + i * cell, j * h];
      plank([x0, y0], [x0, y0 + h], 0.2);
      if ((i + j * 2 + seed) % 3 === 0 && fine) {
        plank([x0, y0], [x0 + cell, y0 + h], 0.17);
        plank([x0 + cell, y0], [x0, y0 + h], 0.17);
      } else pane(x0 + cell / 2, y0 + h * 0.52, cell * 0.2, h * 0.25);
    }
  plank([half, 0], [half, e], 0.2);
  // In the gable.
  plank([-half * 0.55, e + half * PITCH * 0.45], [half * 0.55, e + half * PITCH * 0.45], 0.2);
  plank([0, e + half * PITCH * 0.45], [0, top - 0.3], 0.18);
  for (const s of [-1, 1]) {
    plank([s * half * 0.75, e], [s * half * 0.2, e + half * PITCH * 0.45], 0.17);
    plank([s * half, e], [0, top], 0.24);
  }
  pane(0, e + half * PITCH * 0.22, 0.6, 0.85);
  // The roof: tiles hardly seen, snow a hand deep, round at its edges.
  const [ox, oz] = [0.75, 0.7];
  for (const s of [-1, 1]) {
    m.flat(p.felt).face(
      [
        [0, top + 0.15, f + oz],
        [s * (half + ox), e - ox * PITCH + 0.15, f + oz],
        [s * (half + ox), e - ox * PITCH + 0.15, -f],
        [0, top + 0.15, -f],
      ],
      [s, 1, 0],
    );
    const l = Math.hypot(1, PITCH);
    const n0: V3 = [(s * PITCH) / l, 1 / l, 0];
    const rows: V3[][] = [];
    const steps = fine ? 9 : 5;
    const zs: readonly (readonly [number, number])[] = [
      [f + oz - 0.1, 0],
      [f + oz + 0.12, 0.2],
      [f + oz + 0.02, 0.5],
      [f + oz - 0.5, 0.62],
      [0, 0.62],
      [-f, 0.55],
    ];
    for (const [z, t] of zs)
      rows.push(
        Array.from({ length: steps + 3 }, (_, i): V3 => {
          const k = Math.min(1, Math.max(0, i / steps));
          const end = i > steps ? (i - steps) * 0.5 : 0;
          const q = k * (half + ox) + end * 0.18;
          const thick =
            t * (1 + 0.28 * hills(q * 0.7 + seed, z * 0.4, 3)) * (i > steps ? 1 - end * 0.95 : 1);
          return [
            s * q + n0[0] * thick * (i === 0 ? 0 : 1),
            top + 0.12 - q * PITCH + n0[1] * thick * (i === 0 ? 1.35 : 1),
            z,
          ];
        }),
      );
    m.round(p.snow).grid(s > 0 ? rows : rows.map((q) => q.toReversed()));
  }
  // Chimney.
  const cx = half * (seed % 2 ? 0.45 : -0.5);
  const cy = top - Math.abs(cx) * PITCH;
  slab(m, p.felt, [cx - 0.7, cx + 0.7], [cy - 1.5, cy + 2.6], [-1.6, -0.3]);
  slab(m, p.wall, [cx - 0.85, cx + 0.85], [cy + 2.5, cy + 2.8], [-1.75, -0.15]);
  ball(m.round(p.snow), [cx, cy + 2.8, -0.95], [0.85, 0.42, 0.8], 10, 0.8);
  if (fine) {
    // A door with a wreath and a lamp over it.
    slab(m, p.enamelGreen, [-0.95, 0.95], [-1, 3.2], [f + 0.02, f + 0.2], 0.03);
    slab(m, p.wall, [-1.3, 1.3], [3.2, 3.6], [f, f + 0.6], 0.05);
    ball(m.round(p.snow), [0, 3.6, f + 0.3], [1.3, 0.3, 0.4], 12, 0.8);
    paperStar(m, p.paper, [0, e + half * PITCH * 0.22 + 2.4, f + 0.5], 0.8);
  }
  return m;
}

/** Tower and nave, windows with light in them, a green spire under snow. */
function church(p: Palette): Model {
  const m = new Model();
  const r = 4;
  slab(m, p.wall, [-r, r], [-10, 27], [-r, r]);
  for (const y of [8, 17.5, 26.6])
    slab(m, p.wall, [-r - 0.4, r + 0.4], [y, y + 0.5], [-r - 0.4, r + 0.4], 0.1);
  for (const y of [8.5, 18])
    slab(m, p.snow, [-r - 0.35, r + 0.35], [y, y + 0.35], [r, r + 0.4], 0.1);
  for (const x of [-1.5, 1.5]) {
    slab(m, p.dimpane, [x - 0.7, x + 0.7], [20, 23.4], [r, r + 0.06]);
    ball(m.round(p.dimpane), [x, 23.4, r - 0.02], [0.7, 0.7, 0.08], 12);
    for (let i = 0; i < 4; i++)
      slab(
        m,
        p.black,
        [x - 0.75, x + 0.75],
        [20.3 + i * 0.95, 20.6 + i * 0.95],
        [r + 0.05, r + 0.2],
      );
  }
  // A clock: a lit face.
  ball(m.round(p.farpane), [0, 14.6, r], [1.9, 1.9, 0.12], 26);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    slab(
      m,
      p.black,
      [Math.sin(a) * 1.6 - 0.09, Math.sin(a) * 1.6 + 0.09],
      [14.6 + Math.cos(a) * 1.6 - 0.09, 14.6 + Math.cos(a) * 1.6 + 0.09],
      [r + 0.1, r + 0.16],
    );
  }
  slab(m, p.black, [-0.09, 0.09], [14.5, 15.9], [r + 0.12, r + 0.18]);
  slab(m, p.black, [0, 1], [14.5, 14.68], [r + 0.12, r + 0.18]);
  const tip: V3 = [0, 48, 0];
  for (let i = 0; i < 8; i++) {
    const [a, b] = [((i - 0.5) / 8) * TAU, ((i + 0.5) / 8) * TAU];
    const at = (q: number, k: number, y: number): V3 => [
      Math.sin(q) * r * k,
      y,
      Math.cos(q) * r * k,
    ];
    const out: V3 = [Math.sin((a + b) / 2), 0.4, Math.cos((a + b) / 2)];
    m.flat(i % 3 ? p.snow : p.enamelGreen).face(
      [at(a, 1.2, 27), at(b, 1.2, 27), at(b, 0.75, 32), at(a, 0.75, 32)],
      out,
    );
    m.flat(i % 2 ? p.enamelGreen : p.snow).face([at(a, 0.75, 32), at(b, 0.75, 32), tip], out);
  }
  m.round(p.brass).lathe(
    [
      [47, 0.12],
      [49, 0.1],
      [49.3, 0.5],
      [49.8, 0.5],
      [50, 0.06],
      [52, 0.05],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  slab(m, p.wall, [r, r + 22], [-10, 11], [-5, 4.4]);
  for (let i = 0; i < 4; i++) {
    const x = r + 3.2 + i * 5;
    slab(m, p.pane, [x - 0.95, x + 0.95], [2.6, 7], [4.4, 4.5]);
    ball(m.round(p.pane), [x, 7, 4.4], [0.95, 1.2, 0.1], 14);
    for (const q of [-0.3, 0.3])
      slab(m, p.black, [x + q - 0.06, x + q + 0.06], [2.6, 7.6], [4.45, 4.56]);
    slab(m, p.wall, [x + 2.1, x + 2.9], [-10, 9], [4.4, 5.6]);
    slab(m, p.snow, [x + 2.05, x + 2.95], [9, 9.4], [4.4, 5.7], 0.1);
  }
  m.flat(p.snow).prism(
    [
      [-5.4, 10.6],
      [5.6, 10.6],
      [5.6, 11.3],
      [0.1, 19.4],
      [-5.4, 11.3],
    ],
    [r + 11, 0, -0.3],
    [0, 0, -1],
    Y,
    11.3,
  );
  return m;
}

/** A fir: boughs in whorls, each a drooping fan of needles with snow on it. `lit`: with candles, balls and a star. */
export function fir(p: Palette, high: number, wide: number, seed: number, rich: boolean): Model {
  const m = new Model();
  const r = dice(seed);
  limb(
    m.round(p.bark),
    [
      [0, -1, 0],
      [0, high * 0.5, 0],
      [0, high * 0.97, 0],
    ],
    [wide * 0.1, wide * 0.055, 0.03],
    9,
  );
  const whorls = rich ? 26 : 12;
  for (let j = 0; j < whorls; j++) {
    const t = j / (whorls - 1);
    const y = high * (0.09 + 0.87 * t ** 0.88);
    const reach = wide * (1 - t) ** 0.86 * (1 + 0.12 * Math.sin(j * 2.3)) + 0.25;
    const n = Math.max(5, Math.round((rich ? 12 : 8) * (1 - t * 0.55)));
    for (let k = 0; k < n; k++) {
      const a = ((k + (j % 2) * 0.5 + r(-0.2, 0.2)) / n) * TAU;
      const long = reach * r(0.82, 1.12);
      const [c, s] = [Math.sin(a), Math.cos(a)];
      const droop = long * r(0.24, 0.36) * (1 - t * 0.6);
      const at = (q: number, side: number, up = 0): V3 => {
        const w = side * long * 0.235 * Math.sin(Math.PI * Math.min(1, q * 0.92 + 0.06)) ** 0.8;
        return [
          c * long * q + s * w,
          y - droop * q * q * 1.5 + droop * 0.35 * q - Math.abs(side) * long * 0.07 + up,
          s * long * q - c * w,
        ];
      };
      const green = m.flat(p.fir[(j + k) % 3]!);
      const m2 = rich ? 9 : 5;
      // Needles in tufts along both sides, their points outside.
      for (let i = 0; i < m2; i++) {
        const [q0, q1] = [i / m2, (i + 1) / m2];
        for (const d of [-1, 1]) {
          const tip = at(Math.min(1.06, q1 + 0.07), d * r(0.9, 1.15), -0.04 * long);
          green.face([at(q0, 0, 0.03 * long), at(q1, 0, 0.03 * long), tip], [0, 1, 0]);
          green.face([at(q0, 0, -0.02 * long), at(q1, 0, -0.02 * long), tip], [0, -1, 0]);
        }
      }
      green.face([at(0.9, -0.3), at(0.9, 0.3), at(1.12, 0, -0.05 * long)], [0, 1, 0]);
      if (r() < 0.86) {
        // Snow lies along its back.
        const rows = [-1, -0.4, 0.4, 1].map((d) =>
          Array.from({ length: 5 }, (_, i): V3 => {
            const q = 0.28 + (0.7 * i) / 4;
            const e = Math.sin((Math.PI * i) / 4) * 0.7 + 0.3;
            return at(q, d * 0.8 * e, (Math.abs(d) < 0.9 ? 0.09 : 0.02) * long * e + 0.02);
          }),
        );
        m.round(p.snow).grid(rows.map((q) => q.toReversed()));
      }
      if (!rich) continue;
      if (k % 2 === 0) {
        const [x, y1, z] = at(0.93, 0);
        ball(m.round(p.bulb), [x, y1 + 0.16, z], [0.15, 0.21, 0.15], 6);
      } else if (k % 3 === 0) {
        const [x, y1, z] = at(0.86, 0.2);
        ball(m.round(p.balls[(j + k) % 3]!), [x, y1 - 0.42, z], [0.34, 0.34, 0.34], 8);
      }
    }
  }
  if (rich) {
    paperStar(m, p.bulb, [0, high + 0.7, 0], 1.25);
    paperStar(m, p.paper, [0, high + 0.7, 0], 0.8, TAU / 10);
  }
  return m;
}

/** On a circle around the upright. */
const round = (q: number, k: number, y: number): V3 => [Math.sin(q) * k, y, Math.cos(q) * k];

/** What turns: the round roof, the poles, the horses. Its middle at the origin, on the ground. */
function carousel(p: Palette): [Model, Model] {
  const [still, m] = [new Model(), new Model()];
  const [R, H] = [6, 6.2];
  still.round(p.enamelRed).lathe(
    [
      [-1, R + 0.4],
      [0.35, R + 0.4],
      [0.45, R + 0.3],
      [0.5, 0],
    ],
    40,
    [0, 0, 0],
    "y",
  );
  still.round(p.snow).lathe(
    [
      [-0.4, R + 1.4],
      [-0.1, R + 1],
      [0.05, R + 0.42],
    ],
    40,
    [0, 0, 0],
    "y",
  );
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ball(
      still.round(p.bulb),
      [Math.sin(a) * (R + 0.42), 0.12, Math.cos(a) * (R + 0.42)],
      [0.12, 0.12, 0.12],
      6,
    );
  }
  m.round(p.enamelCream).lathe(
    [
      [0.5, 1.5],
      [H, 1.5],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    slab(
      m,
      i % 2 ? p.enamelGold : p.enamelRed,
      [Math.sin(a) * 1.5 - 0.16, Math.sin(a) * 1.5 + 0.16],
      [0.9, H - 0.4],
      [Math.cos(a) * 1.5 - 0.16, Math.cos(a) * 1.5 + 0.16],
    );
  }
  const n = 16;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    const mat = i % 2 ? p.red : p.cream;
    m.round(mat).grid([
      [round(a, R + 0.6, H), round(b, R + 0.6, H)],
      [round(a, R * 0.55, H + 1.3), round(b, R * 0.55, H + 1.3)],
      [round(a, 0.2, H + 3), round(b, 0.2, H + 3)],
    ]);
    m.flat(i % 2 ? p.enamelCream : p.enamelRed).face(
      [
        round(a, R + 0.62, H - 0.8),
        round(b, R + 0.62, H - 0.8),
        round(b, R + 0.62, H + 0.06),
        round(a, R + 0.62, H + 0.06),
      ],
      [Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2)],
    );
    const [x, y, z] = round(a, R + 0.7, H - 0.02);
    ball(m.round(p.bulb), [x, y, z], [0.16, 0.16, 0.16], 7);
    ball(m.round(p.bulb), round(a, R + 0.66, H - 0.84), [0.11, 0.11, 0.11], 6);
  }
  m.round(p.snow).lathe(
    [
      [H + 1.3, R * 0.56],
      [H + 1.55, R * 0.52],
      [H + 2.4, R * 0.3],
      [H + 3.25, 0.3],
    ],
    24,
    [0, 0, 0],
    "y",
  );
  ball(m.round(p.brass), [0, H + 3.5, 0], [0.36, 0.36, 0.36], 14);
  m.round(p.enamelCream).lathe(
    [
      [H - 0.05, 1.4],
      [H - 0.06, R + 0.6],
    ]
      .map(([y, q]) => [y!, q!] as const)
      .toReversed(),
    n,
    [0, 0, 0],
    "y",
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const q = i % 2 ? 4.9 : 3.7;
    const mount = new Model();
    horse(
      mount,
      p,
      [0, 1.05 + 0.5 * Math.sin(i * 2.4), 0],
      1.45,
      [p.enamelCream, p.enamelBlue, p.pale, p.enamelGreen][i % 4]!,
    );
    mount.round(p.brass).lathe(
      [
        [0.5, 0.07],
        [H, 0.07],
      ],
      8,
      [0, 0, 0],
      "y",
    );
    for (const [mat, part] of mount.parts)
      m.round(mat).append(part.round, { at: [Math.sin(a) * q, 0, Math.cos(a) * q], yaw: a });
  }
  return [still, m];
}

/** People in long coats, only as shapes against the light. */
function people(p: Palette, seed: number): Model {
  const m = new Model();
  const r = dice(seed);
  for (let i = 0; i < 3; i++) {
    const [x, z, h] = [
      i * 1.9 - 1.9 + r(-0.3, 0.3),
      r(-0.8, 0.8),
      r(4.7, 5.8) * (i === 2 && seed % 2 ? 0.62 : 1),
    ];
    const coat = [p.figure, p.felt, p.figure][i]!;
    m.round(p.figure).lathe(
      [
        [0, 0.12 * h],
        [0.18 * h, 0.1 * h],
      ],
      9,
      [x, 0, z],
      "y",
    );
    m.round(coat).lathe(
      [
        [0.14 * h, 0.155 * h],
        [0.4 * h, 0.12 * h],
        [0.7 * h, 0.125 * h],
        [0.79 * h, 0.09 * h],
        [0.82 * h, 0.03 * h],
      ],
      12,
      [x, 0, z],
      "y",
    );
    ball(m.round(p.ginger), [x, 0.88 * h, z], [0.062 * h, 0.075 * h, 0.065 * h], 10);
    m.round(i % 2 ? p.red : p.figure).lathe(
      [
        [0.89 * h, 0.075 * h],
        [0.93 * h, 0.075 * h],
        [0.99 * h, 0.05 * h],
        [1.01 * h, 0],
      ],
      10,
      [x, 0, z],
      "y",
    );
    m.round(i % 2 ? p.figure : p.red).lathe(
      [
        [0.77 * h, 0.095 * h],
        [0.81 * h, 0.1 * h],
        [0.84 * h, 0.07 * h],
      ],
      10,
      [x, 0, z],
      "y",
    );
    for (const s of [-1, 1])
      limb(
        m.round(coat),
        [
          [x + s * 0.11 * h, 0.74 * h, z],
          [x + s * 0.15 * h, 0.55 * h, z + 0.05 * h],
          [x + s * 0.08 * h, 0.44 * h, z + 0.12 * h],
        ],
        [0.04 * h, 0.036 * h, 0.03 * h],
        6,
      );
  }
  return m;
}

/** A twig near the eye. */
function nearTwig(m: Model, p: Palette, from: V3, to: V3, seed: number): void {
  const r = dice(seed);
  const n = 9;
  const path = Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - 0.5 * t * t,
      from[2] + (to[2] - from[2]) * t,
    ];
  });
  const needle = (a: V3, b: V3): void => spike(m.flat(p.fir[Math.floor(r(0, 3))]!), a, b, 0.022, 3);
  const dress = (q: readonly V3[], thick: number, long: number): void => {
    limb(m.round(p.twig), q, (t) => thick * (1 - 0.7 * t), 6);
    for (let i = 0; i + 1 < q.length; i++) {
      const [a, b] = [q[i]!, q[i + 1]!];
      const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d);
      for (let k = 0; k < 19; k++) {
        const t = r();
        const w = r(0, TAU);
        const o: V3 = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
        needle(o, [
          o[0] + (d[0] / l) * long * 0.7 - (d[1] / l) * Math.sin(w) * long,
          o[1] + (d[1] / l) * long * 0.7 + (d[0] / l) * Math.sin(w) * long,
          o[2] + Math.cos(w) * long,
        ]);
      }
      if (i % 2 === 0)
        ball(
          m.round(p.snow),
          [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.1, a[2]],
          [l * 0.55, 0.12, 0.17],
          9,
        );
    }
  };
  dress(path, 0.07, 0.34);
  for (let i = 2; i < n; i += 2)
    for (const s of [-1, 1]) {
      const a = path[i]!;
      const long = 1.35 * (1 - i / (n + 2));
      const way = Math.atan2(to[1] - from[1], to[0] - from[0]) + s * 0.75;
      dress(
        Array.from({ length: 4 }, (_, k): V3 => [
          a[0] + Math.cos(way) * long * (k / 3),
          a[1] + Math.sin(way) * long * (k / 3) - 0.1 * (k / 3),
          a[2] + 0.1 * s * k,
        ]),
        0.035,
        0.26,
      );
    }
}

export const FIR = { x: 104, z: -21, high: 25 } as const;
export const RIDE = { x: 214, z: -20 } as const;

export async function buildTown(
  kit: Kit,
  level: Level,
  p: Palette,
): Promise<(time: number) => void> {
  const r = dice(2025);
  const near = [
    house(p, 12, 11, 12.5, 3, true),
    house(p, 9.5, 10, 14, 6, true),
    house(p, 14, 12, 11, 9, true),
    house(p, 10.5, 11, 9.5, 12, true),
  ];
  await breathe();
  const far = [
    house(p, 12, 11, 12.5, 4, false),
    house(p, 9.5, 10, 14, 7, false),
    house(p, 14, 12, 10, 10, false),
  ];
  const WIDE = [12, 9.5, 14, 10.5];
  const a: (readonly [number, number, number, number, number])[][] = near.map(() => []);
  const b: typeof a = far.map(() => []);
  // Rows down the slope; where fir and carousel stand the first one is open.
  for (const [z, size, fine] of [
    [-38, 0.95, true],
    [-56, 1, true],
    [-78, 1.05, false],
    [-104, 1.15, false],
    [-138, 1.3, false],
  ] as const) {
    const reach = 30 - z * 0.62;
    for (let x = -reach + r(0, 6); x < 262 + reach;) {
      const kind = Math.floor(r(0, fine ? 4 : 3));
      const w = WIDE[kind]! * size;
      const deep = z + r(-2.5, 2.5);
      const at = x + w / 2;
      const open =
        z > -45 &&
        (Math.abs(at - FIR.x) < 17 || Math.abs(at - RIDE.x) < 15 || Math.sin(at * 0.09 + 1) > 0.45);
      if (!open)
        (fine ? a : b)[kind]!.push([
          at,
          squareAt(level, at, deep) - 0.6,
          deep,
          r(-0.16, 0.16),
          size,
        ]);
      x += w + r(0.4, z > -60 ? 5 : 2.4) * size;
    }
  }
  for (const [i, m] of [...near, ...far].entries()) {
    await breathe();
    kit.many(m, [...a, ...b][i]!, { castsShadow: false });
  }
  await breathe();
  kit.many(
    church(p),
    [
      [48, squareAt(level, 48, -74) - 1, -74, 0.12, 1],
      [236, squareAt(level, 236, -92) - 1, -92, -0.1, 1.15],
      [146, squareAt(level, 146, -120) - 1, -120, 0.2, 1.25],
    ],
    { castsShadow: false },
  );

  await breathe();
  const great = fir(p, FIR.high, 8, 5, true);
  kit.many(great, [[FIR.x, squareAt(level, FIR.x, FIR.z), FIR.z, 0, 1]], { castsShadow: false });
  await breathe();
  const small = fir(p, 9, 3.2, 8, false);
  const woods: (readonly [number, number, number, number, number])[] = [];
  for (let x = -30; x < 285; x += r(9, 17)) {
    const z = r(-34, -17);
    if (Math.abs(x - FIR.x) < 13 || Math.abs(x - RIDE.x) < 11) continue;
    woods.push([x, squareAt(level, x, z) - 0.2, z, r(0, 6), r(0.6, 1.25)]);
  }
  for (let x = -130; x < 390; x += r(5, 10)) {
    const z = r(-190, -150);
    woods.push([x, squareAt(level, x, z) + 2, z, r(0, 6), r(1.2, 2.2)]);
  }
  kit.many(small, woods, { castsShadow: false });
  for (const seed of [3, 4, 6]) {
    await breathe();
    const spots: (readonly [number, number, number, number, number])[] = [];
    for (let x = seed * 5 - 20; x < 275; x += r(24, 42)) {
      const z = r(-27, -19);
      if (Math.abs(x - FIR.x) < 10 && z < -14) continue;
      spots.push([x, squareAt(level, x, z), z, r(-1, 1), 1]);
    }
    kit.many(people(p, seed), spots, { castsShadow: false });
  }

  await breathe();
  // Hills at the end of it all, white against the last light.
  const land = new Model();
  for (const [z, high, seed] of [
    [-230, 13, 1],
    [-330, 34, 5],
  ] as const)
    land.round(p.field).grid(
      Array.from({ length: 7 }, (_, j) =>
        Array.from({ length: 66 }, (__, i): V3 => {
          const x = -420 + i * 17;
          const crest =
            high *
            (0.7 +
              0.24 * Math.sin(x * 0.011 + seed) +
              0.14 * Math.sin(x * 0.027 + seed * 2.7) +
              0.05 * hills(x * 0.08, 1, seed));
          const t = j / 6;
          return [x, -24 + (crest + 24) * Math.sin((t * Math.PI) / 2), z - t * 60];
        }),
      ),
    );
  kit.place(land, false);
  // The blue of the hour, laid over the whole sky.
  const air = new Model();
  air
    .flat(kit.stuff.plain({ baseColor: [0, 0, 0], roughness: 1, opacity: 0.4, emissive: SKY }))
    .face(
      [
        [-900, -200, -410],
        [1200, -200, -410],
        [1200, 500, -410],
        [-900, 500, -410],
      ],
      [0, 0, 1],
    );
  kit.place(air, false);

  await breathe();
  const twigs = new Model();
  for (const [x, y, way, seed] of [
    [15.5, 2.6, -1, 1],
    [44, -1.1, 1, 2],
    [63.4, 0.4, -1, 3],
    [91, 1.6, -1, 4],
    [113, -1.2, 1, 5],
    [139, 6.1, -1, 6],
    [151, 1.2, 1, 7],
    [182, 2.4, -1, 8],
    [210, 0.2, 1, 9],
    [239, 1.4, 1, 10],
  ] as const) {
    nearTwig(twigs, p, [x - way * 2.8, y - 1.1, 5.4], [x + way * 1.1, y + 0.5, 4.8], seed);
    nearTwig(twigs, p, [x - way * 3.2, y - 1.9, 5.8], [x + way * 0.2, y - 0.9, 5.2], seed + 40);
  }
  await kit.settle(twigs, false);

  await breathe();
  const [stand, turns] = carousel(p);
  const ry = squareAt(level, RIDE.x, RIDE.z) + 0.4;
  kit.many(stand, [[RIDE.x, ry, RIDE.z, 0, 1]], { castsShadow: false });
  const slot = kit.mover(turns, 1, false);
  return (time) => kit.put(slot, RIDE.x, ry, RIDE.z, time * 0.24);
}
