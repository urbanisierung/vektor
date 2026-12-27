/** What one runs on in the garden: turf over earth, dry walls, bricks, flowerpots, leaves on their stalks. */
import type { MaterialId } from "@vektor/engine";
import { add, cross, type Mesher, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Ledge, Level, Ramp, Solid } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { hills } from "../../look/noise";

/** How far turf reaches behind the way and before it. */
const BACK = -5;
const FRONT = 1.7;
const TAU = Math.PI * 2;

/** Earth from `x` to `x + w`, its top going from `y0` to `y1`. `left`, `right`: it goes on there, so no edge. */
function mound(
  turf: Mesher,
  earth: Mesher,
  { x, w, y0, y1, base }: Omit<Ramp, "stuff">,
  left: boolean,
  right: boolean,
): void {
  const [x0, x1] = [left ? x - 0.4 : x, right ? x + w + 0.4 : x + w];
  const top = (px: number): number => y0 + (y1 - y0) * Math.max(0, Math.min(1, (px - x) / w));
  const nx = Math.max(3, Math.round((x1 - x0) / 0.62));
  // Once around from the back over the top and down the front: z, height under the top, and how loose the earth is.
  const profile: [number, number, number][] = [
    [BACK - 1.6, -5, 1],
    [BACK - 0.9, -1.6, 1],
    [BACK, -0.5, 0.8],
    [-3.2, -0.12, 0.5],
    [-1.9, 0, 0.25],
    [-0.9, 0, 0],
    [0, 0, 0],
    [0.8, 0, 0],
    [1.25, -0.05, 0.12],
    [FRONT - 0.12, -0.17, 0.25],
    [FRONT, -0.42, 0.5],
    [FRONT - 0.06, -0.85, 0.9],
    [FRONT - 0.16, -1.5, 1],
    [FRONT - 0.1, -2.3, 1],
    [FRONT + 0.05, -3.3, 1],
    [FRONT + 0.1, -4.6, 1],
    [FRONT + 0.2, -7, 1],
    [FRONT + 0.2, base - y0, 1],
  ];
  const rows = profile.map(([z, down, loose]) =>
    Array.from({ length: nx + 1 }, (_, i): V3 => {
      const px = x0 + ((x1 - x0) * i) / nx;
      const n =
        hills(px * 0.55, z * 0.7 + down * 0.8, 5) * 0.34 +
        hills(px * 1.7, z + down * 1.9, 9) * 0.13;
      const wide = z > 0 ? n * loose : 0;
      return [px, Math.max(base, top(px) + down + (down > -0.6 ? n * loose * 0.35 : 0)), z + wide];
    }),
  );
  const at = 11;
  turf.grid(rows.slice(0, at).toReversed());
  earth.grid(rows.slice(at - 1).toReversed());
  for (const [side, open] of [
    [-1, !left],
    [1, !right],
  ] as const) {
    if (!open) continue;
    const i = side < 0 ? 0 : nx;
    const edge = rows.map((r) => r[i]!);
    // The end of it: from the edge in to a rib in the middle of the face.
    const deep = 9;
    const face: V3[][] = [];
    for (let k = 0; k <= deep; k++) {
      const t = k / deep;
      face.push(
        edge.slice(2, 13).map(([px, , z], j): V3 => {
          const from = edge[j + 2]![1];
          const y = from + (base - from) * t;
          return [px + side * (0.03 + 0.05 * hills(z * 1.3, y * 1.1, 3)) * Math.min(1, k), y, z];
        }),
      );
    }
    earth.grid(side < 0 ? face.toReversed() : face);
  }
}

/** Stones laid without mortar; the ones on top are flat. */
function wall(model: Model, stones: readonly MaterialId[], s: Solid, seed: number): void {
  const luck = random(seed);
  const top = s.y + s.h;
  const lay = (
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    flat: boolean,
  ): void =>
    model
      .flat(stones[Math.floor(luck() * stones.length)]!)
      .box([x, y, z], [hx, hy, hz], flat ? 0.06 : 0.1, flat ? 0 : (luck() - 0.5) * 0.09);
  const course = (y: number, h: number, flat: boolean, z: number, deep: number): void => {
    let x = s.x;
    while (x < s.x + s.w - 0.01) {
      let l = flat ? 1.5 + luck() * 0.9 : 0.8 + luck() * 1.1;
      if (s.x + s.w - x - l < 0.6) l = s.x + s.w - x;
      const out = flat ? 0.08 : (luck() - 0.5) * 0.22;
      lay(x + l / 2, y + h / 2, z + out, l / 2 - 0.02, h / 2 - 0.015, deep, flat);
      x += l;
    }
  };
  course(top - 0.42, 0.42, true, -0.35, 1.9);
  let y = top - 0.42;
  while (y > Math.max(s.y, -6)) {
    const h = 0.5 + luck() * 0.42;
    course(y - h, h, false, 0.45, 0.9);
    y -= h;
  }
  // Behind the face it is dark.
  model
    .flat(stones[0]!)
    .box(
      [s.x + s.w / 2, (s.y + top - 0.5) / 2, -1.1],
      [s.w / 2 - 0.12, (top - 0.5 - s.y) / 2, 1.1],
    );
}

function bricks(model: Model, stuff: readonly MaterialId[], s: Solid, seed: number): void {
  const luck = random(seed);
  const rows = Math.round(s.h / 0.5);
  const high = s.h / rows;
  for (let r = 0; r < rows; r++) {
    const across = r % 2 === 1;
    const n = Math.max(1, Math.round(s.w / (across ? 0.75 : 1.5)));
    const l = s.w / n;
    for (let i = 0; i < n; i++)
      for (let k = 0; k < (across ? 2 : 3); k++) {
        const deep = across ? 0.74 : 0.49;
        const z = across ? -0.75 + k * 1.5 : -1 + k;
        model
          .flat(stuff[Math.floor(luck() * stuff.length)]!)
          .box(
            [s.x + l * (i + 0.5), s.y + high * (r + 0.5), z + (luck() - 0.5) * 0.08],
            [l / 2 - 0.015, high / 2 - 0.008, deep],
            0.035,
            (luck() - 0.5) * 0.03,
          );
      }
  }
}

/** A flowerpot stood on its head: `r` at the rim, which is below. */
export function flowerpot(m: Mesher, at: V3, r: number, h: number): void {
  turned(
    m,
    at,
    [
      [0, r * 0.88],
      [0, r],
      [h * 0.2, r],
      [h * 0.215, r * 0.985],
      [h * 0.22, r * 0.945],
      [h * 0.96, r * 0.9],
      [h, r * 0.87],
      [h, r * 0.16],
      [h - 0.1, r * 0.15],
      [h - 0.1, 0],
    ],
    44,
  );
}

/** A leaf that carries: flat on top, held by a stalk that comes up from behind. */
function leaf(blade: Mesher, stalk: Mesher, l: Ledge, seed: number): void {
  const luck = random(seed);
  const [n, k] = [22, 8];
  const deep = 1.15;
  const half = l.w / 2;
  const middle = l.x + half;
  const point = (u: number, v: number, side: number): V3 => {
    // u along x, -1..1, v across, -1..1. Broad, a tip on the right, teeth on the rim.
    const a = Math.abs(u);
    const wide = deep * (1 - a ** 3.4) ** 0.55 * (1 + 0.05 * Math.sin(u * 46));
    const z = v * wide - 0.05;
    const vein = 0.02 * Math.cos((u * 9 - Math.abs(v) * 3.5) * 2.4);
    const y =
      l.y +
      0.02 -
      0.24 * v * v -
      0.2 * Math.max(0, a - 0.82) * 5 * 0.4 +
      vein -
      (side < 0 ? 0.03 : 0);
    return [middle + u * (half + 0.12), y, z];
  };
  for (const side of [1, -1]) {
    const rows = Array.from({ length: k + 1 }, (_, j) =>
      Array.from({ length: n + 1 }, (__, i) => point((i / n) * 2 - 1, (j / k) * 2 - 1, side)),
    );
    blade.grid(side > 0 ? rows.toReversed() : rows);
  }
  stalk.pipe(
    Array.from({ length: 9 }, (_, i): V3 => [middle - half * (0.98 - i * 0.22), l.y - 0.06, -0.05]),
    0.035,
    6,
  );
  const lean = (luck() - 0.5) * 2.4;
  const foot = Math.min(l.y - 7, -5);
  stalk.pipe(
    Array.from({ length: 12 }, (_, i): V3 => {
      const t = i / 11;
      return [
        middle - half * 0.5 + lean * t * t + 0.25 * Math.sin(t * 5),
        l.y - 0.1 - (l.y - foot) * t ** 1.25,
        -0.3 - 2.6 * Math.sin(Math.min(1, t * 1.6) * 1.57),
      ];
    }),
    0.12,
    9,
  );
}

export interface Ground {
  /** Where turf lies: from, to and the height at both ends. */
  readonly lawns: readonly Omit<Ramp, "stuff" | "base">[];
}

export function buildGround(kit: Kit, level: Level): Ground {
  const { of, plain } = kit.stuff;
  const model = new Model();
  const turf = of("turf", 0xffffff, { translucency: 0.4 });
  const earth = of("trodden", 0xd8b898);
  const stones = [0xe8e4da, 0xd6d2c6, 0xc8c8c0, 0xe4dac4].map((c) =>
    of("limestone", c, { tiling: 0.31 }),
  );
  const reds = [0xc98066, 0xb86a50, 0xd49a7c, 0xa85c48].map((c) => of("clay", c));
  const clay = of("clay", 0xd98a62);
  const blade = plain({ baseColor: [0.2, 0.4, 0.06], roughness: 0.42, translucency: 0.55 });
  const pale = plain({ baseColor: [0.3, 0.4, 0.12], roughness: 0.6, translucency: 0.2 });
  const oak = of("board", 0xcdb08a);

  const pieces: Omit<Ramp, "stuff">[] = [
    ...level.solids
      .filter((s) => s.stuff === "bank")
      .map((s) => ({ x: s.x, w: s.w, y0: s.y + s.h, y1: s.y + s.h, base: s.y })),
    ...level.ramps,
  ];
  const tops = [
    ...pieces,
    ...level.solids
      .filter((s) => s.stuff === "stone")
      .map((s) => ({ x: s.x, w: s.w, y0: s.y + s.h, y1: s.y + s.h, base: s.y })),
  ];
  for (const p of pieces) {
    const left = tops.some((q) => Math.abs(q.x + q.w - p.x) < 0.01 && Math.abs(q.y1 - p.y0) < 0.01);
    const right = tops.some(
      (q) => Math.abs(p.x + p.w - q.x) < 0.01 && Math.abs(p.y1 - q.y0) < 0.01,
    );
    mound(model.round(turf), model.round(earth), p, left, right);
  }
  // Stones that stick in the earth.
  const luck = random(4);
  for (const p of pieces)
    for (let x = p.x + 0.8; x < p.x + p.w - 0.8; x += 0.9 + luck() * 1.6) {
      const t = (x - p.x) / p.w;
      const r = 0.12 + 0.24 * luck() ** 2;
      ball(
        model.round(stones[Math.floor(luck() * 4)]!),
        [x, p.y0 + (p.y1 - p.y0) * t - 0.9 - luck() * 4, FRONT - 0.05],
        [r * 1.3, r, r * 0.9],
        9,
        0.85,
      );
    }
  level.solids.forEach((s, i) => {
    if (s.stuff === "stone") wall(model, stones, s, 40 + i);
    if (s.stuff === "brick") bricks(model, reds, s, 70 + i);
    if (s.stuff === "pot") flowerpot(model.round(clay), [s.x + s.w / 2, s.y, 0], s.w / 2, s.h);
    if (s.stuff === "wood") portal(model, oak, reds, of("metal", 0x3a3a3c, { metallic: 0.6 }), s);
  });
  level.ledges.forEach((l, i) => {
    if (l.stuff === "leaf") leaf(model.round(blade), model.round(pale), l, 11 + i);
    else {
      const m = model.flat(oak);
      m.box([l.x + l.w / 2, l.y - 0.13, 0], [l.w / 2, 0.13, 0.95], 0.03);
      for (const d of [0.3, l.w - 0.3])
        m.box([l.x + d, l.y - 2.4, -1.05], [0.14, 2.8, 0.12], 0.02, 0.1);
    }
  });
  kit.place(model, true, 50);
  return { lawns: pieces };
}

/** The portal in the wall that the gate slides up into. */
function portal(
  model: Model,
  oak: MaterialId,
  reds: readonly MaterialId[],
  iron: MaterialId,
  s: Solid,
): void {
  const m = model.flat(oak);
  const middle = s.x + s.w / 2;
  const foot = s.y - 5.2;
  m.box([middle, s.y + 0.4, 0], [s.w / 2, 0.4, 1.6], 0.05);
  for (let i = 0; i < 6; i++) {
    const h = (s.h - 2.2) / 6;
    m.box([middle, s.y + 0.8 + h * (i + 0.5), 0], [s.w / 2 - 0.12, h / 2 - 0.02, 1.45], 0.03);
  }
  for (const x of [s.x + 0.3, s.x + s.w - 0.3])
    m.box([x, (foot + s.y) / 2, -1.45], [0.26, (s.y - foot) / 2, 0.26], 0.05);
  const roof = s.y + s.h - 1.4;
  for (const side of [-1, 1])
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 5; i++) {
        const z = -1.9 + i * 0.95;
        const x = middle + side * (0.28 + r * 0.58);
        const y = roof + 1.35 - r * 0.38;
        model.round(reds[(i * 3 + r * 5 + (side > 0 ? 1 : 0)) % 4]!).prism(
          [
            [-0.4, 0.22],
            [0.4, -0.27],
            [0.4, -0.17],
            [-0.4, 0.32],
          ],
          [x, y, z],
          [side, 0, 0],
          [0, 1, 0],
          side * 0.46,
        );
      }
  model.round(reds[1]!).pipe(
    [
      [middle, roof + 1.72, -2.4],
      [middle, roof + 1.72, 2.4],
    ],
    0.2,
    10,
  );
  for (const x of [s.x + 0.5, s.x + s.w - 0.5])
    ball(model.round(iron), [x, s.y + 0.4, 1.6], [0.1, 0.1, 0.06], 10);
}

/** One tuft: blades that bend outwards. */
export function tuft(
  m: Mesher,
  blades: number,
  high: number,
  reach: number,
  wide: number,
  seed: number,
): void {
  const luck = random(seed);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * TAU + luck();
    const out: V3 = [Math.sin(a), 0, Math.cos(a)];
    const h = high * (0.6 + 0.5 * luck());
    const r = reach * (0.35 + 0.9 * luck());
    const foot = scale(out, reach * 0.35 * luck());
    const w = unit(cross(out, [0, 1, 0]));
    const line = [0, 0.4, 0.75, 1].map((t): V3 =>
      add(foot, [out[0] * r * t * t, h * t * (1 - 0.18 * t), out[2] * r * t * t]),
    );
    for (let k = 0; k < 3; k++) {
      const [p, q] = [line[k]!, line[k + 1]!];
      const [a0, a1] = [wide * (1 - k / 3.4), wide * (1 - (k + 1) / 3)];
      const quad = [
        add(p, scale(w, a0)),
        sub(p, scale(w, a0)),
        sub(q, scale(w, a1)),
        add(q, scale(w, a1)),
      ] as const;
      m.tri(quad[0], quad[1], quad[2]);
      m.tri(quad[0], quad[2], quad[3]);
      m.tri(quad[2], quad[1], quad[0]);
      m.tri(quad[3], quad[2], quad[0]);
    }
  }
}
