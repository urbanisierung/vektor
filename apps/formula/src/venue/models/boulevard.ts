/**
 * The boulevard at night: ten hotels, each with one idea, and what stands before them: signs, fountains, an arch of light, a great wheel.
 * All of our own design. By day they are glass and pale stone; what glows here burns only as far as the hour's lamps do.
 */
import type { Rgb } from "@vektor/engine";
import { circle, type P2, rect, type Shape, type V3 } from "@vektor/shell/shape";
import { Print, printed } from "../brands";
import { cast, DARK, glass, type Kit, lit, type Model, paint, STEEL, type Stuff } from "../kit";
import { write } from "./neon";

type Level = 0 | 1 | 2;
const TURN = Math.PI * 2;

/** A line of light, never thinner than a pixel. */
const neon = (emissive: Rgb): Stuff => ({
  lines: true,
  roughness: 0.5,
  baseColor: [0.4, 0.4, 0.4],
  atNight: true,
  emissive,
});
/** A surface that shines by itself at night. */
const shine = (emissive: Rgb, baseColor: Rgb = [0.5, 0.5, 0.5]): Stuff => ({
  baseColor,
  roughness: 0.6,
  lit: true,
  atNight: true,
  emissive,
});
export const LIGHT = {
  rose: neon([7, 0.9, 3.6]),
  blue: neon([0.9, 2.8, 8]),
  gold: neon([7.5, 4, 1.2]),
  mint: neon([0.8, 5.4, 3]),
  violet: neon([3.4, 1.2, 7.6]),
  white: neon([5.4, 5.4, 6]),
  red: neon([12, 1, 0.5]),
} as const;
type Hue = keyof typeof LIGHT;

/** Metres that a repeat of 8 by 4 windows covers: rooms of a hotel. */
const ROOMS: P2 = [10, 13.2];
/** Panes with a tint, and the colour of the lamps behind them. */
const panes = (baseColor: Rgb, emissive: Rgb = [2.4, 1.8, 1.1]): Stuff => ({
  ...glass,
  repeat: ROOMS,
  baseColor,
  emissive,
});
/** Pale stone in the light of lamps at its foot. */
const STONE: Stuff = {
  ...cast([0.62, 0.58, 0.52]),
  lit: true,
  atNight: true,
  emissive: [0.62, 0.5, 0.36],
};
/** Edges of floors, frames: pale, in the light of all those windows. */
const TRIM: Stuff = {
  baseColor: [0.72, 0.71, 0.68],
  roughness: 0.5,
  lit: true,
  atNight: true,
  emissive: [0.34, 0.28, 0.24],
};
const ROOF = cast([0.3, 0.29, 0.28]);
/** Ceilings full of bulbs over the drives. */
const CEILING = shine([5.5, 3.9, 2.1], [0.7, 0.62, 0.5]);
/** Halls and shops behind the ground floor's glass: all of them burn. */
const HALLS: Stuff = {
  ...glass,
  baseColor: [1.2, 1.05, 0.85],
  emissive: [6, 4.4, 2.6],
  repeat: [24, 16.4],
};
const PAVING: Stuff = {
  ...cast([0.34, 0.31, 0.27]),
  porosity: 0.8,
  lit: true,
  atNight: true,
  emissive: [0.5, 0.38, 0.24],
};
const HEDGE = shine([1.1, 1.3, 0.7], [0.05, 0.1, 0.03]);

/** `n` of `count` points along a line of light, thinned for phones and from afar. */
const steps = (kit: Kit, level: Level, near: number): number =>
  Math.max(4, Math.round((near / [1, 2, 4][level]!) * (kit.lean ? 0.6 : 1)));

/** A wall along a path on the ground, every piece as high as `top` says; its windows run on from piece to piece. */
function skin(
  shape: Shape,
  path: readonly P2[],
  from: number,
  top: (i: number) => number,
  [wide, high]: P2 = ROOMS,
): void {
  let u = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const next = u + Math.hypot(b[0] - a[0], b[1] - a[1]) / wide;
    const [ta, tb] = [top(i - 1), top(i)];
    shape.face(
      [
        [a[0], from, a[1]],
        [a[0], ta, a[1]],
        [b[0], tb, b[1]],
        [b[0], from, b[1]],
      ],
      [
        [u, 0],
        [u, -(ta - from) / high],
        [next, -(tb - from) / high],
        [next, 0],
      ],
    );
    u = next;
  }
}

/**
 * What the ground floors have in common: a hall of stone and shops, a canopy full of bulbs over the drive, a line of light along the edge,
 * the hotel's name on it. It reaches from z = 0 back to `deep`.
 */
function podium(
  kit: Kit,
  level: Level,
  {
    wide,
    deep,
    high = 13,
    hue,
    name,
  }: { wide: number; deep: number; high?: number; hue: Hue; name: string },
): void {
  const stone = kit.of(STONE);
  stone.walls(rect(0, 6 + deep / 2, wide, deep), { from: -4, to: high, top: false });
  kit.of(ROOF).flat(rect(0, 6 + deep / 2, wide, deep), high - 0.4);
  const light = kit.of(LIGHT[hue]);
  const [a, front] = [wide / 2, 5.8];
  light.line(
    [
      [-a, high, deep + 6],
      [-a - 0.2, high, front],
      [a + 0.2, high, front],
      [a, high, deep + 6],
    ],
    0.16,
  );
  if (level < 2)
    light.line(
      [
        [-a, 6.4, front],
        [a, 6.4, front],
      ],
      0.09,
    );
  // A front of glass two floors high between piers of stone, bright as a shop.
  const glazed = high - 3.4;
  kit
    .of(HALLS)
    .walls(rect(0, 6 + deep / 2, wide - 1, deep + 0.5), { from: 0.4, to: glazed, top: false });
  const bays = Math.round(wide / (level === 2 ? 36 : level ? 18 : 9));
  const piers = kit.of(STONE);
  for (let i = 0; i <= bays; i++) {
    const x = -a + 0.6 + (i * (wide - 1.2)) / bays;
    piers.walls(rect(x, 5.5, 1.5, 1.1), { from: -2, to: glazed + 0.3 });
  }
  // The forecourt: pale paving in all that light, out to the kerb.
  if (level < 2) kit.of(PAVING).walls(rect(0, -3.5, wide, 19), { from: -1.5, to: 0.16 });
  // The canopy, on thin columns.
  const c = Math.min(22, wide * 0.24);
  kit.of(TRIM).walls(rect(0, 0, c * 2, 13), { from: 6.6, to: 7.9 });
  kit.of(CEILING).flat(rect(0, 0, c * 2 - 0.6, 12.4), 6.58, false);
  light.line(
    [
      [-c, 7.2, 6],
      [-c, 7.2, -6.6],
      [c, 7.2, -6.6],
      [c, 7.2, 6],
    ],
    0.12,
  );
  if (level < 2)
    for (const x of [-0.86, -0.3, 0.3, 0.86])
      kit.of(TRIM).bar([x * c, -1, -5], [x * c, 6.6, -5], 0.7);
  write(light, name, 5.2, [0, high + 1.4, 6.4]);
}

const slab = (kit: Kit, outline: readonly P2[], y: number, thick = 0.5): void =>
  void kit.of(TRIM).walls(outline, { from: y - thick, to: y, bottom: true });

type Build = (kit: Kit, level: Level) => void;

const roll = (t: number): number => 26 + 4.5 * Math.sin(t * 9.4 + 0.6);
const crest = (t: number): number => 104 + 13 * Math.sin(t * 6.3 - 0.9);

/** SWELL: a long slab whose front and roof roll like the sea, and waves of light run over it. */
const swell: Build = (kit, level) => {
  podium(kit, level, { wide: 124, deep: 44, hue: "blue", name: "SWELL" });
  const n = steps(kit, level, 32);
  const front = Array.from({ length: n + 1 }, (_, i): P2 => [-54 + (108 * i) / n, roll(i / n)]);
  const back = front.map(([x, z]): P2 => [x, z + 20]);
  const highs = front.map((_, i) => crest(i / n));
  const sea = kit.of(panes([0.62, 0.9, 1.08], [1.5, 1.9, 2.3]));
  skin(sea, front, 12, (i) => highs[i]!);
  skin(sea, back.toReversed(), 12, (i) => highs[n - i]!);
  for (const [i, turned] of [
    [0, true],
    [n, false],
  ] as const) {
    const ends = [front[i]!, back[i]!];
    skin(kit.of(TRIM), turned ? ends.toReversed() : ends, 12, () => highs[i]!);
  }
  const roof = kit.of(TRIM);
  for (let i = 0; i < n; i++)
    roof.facing(
      [
        [front[i]![0], highs[i]!, front[i]![1]],
        [front[i + 1]![0], highs[i + 1]!, front[i + 1]![1]],
        [back[i + 1]![0], highs[i + 1]!, back[i + 1]![1]],
        [back[i]![0], highs[i]!, back[i]![1]],
      ],
      [0, 1, 0],
    );
  const waves = level === 2 ? 3 : 6;
  for (let k = 0; k <= waves; k++) {
    const t = k / waves;
    kit.of(k % 2 ? LIGHT.violet : LIGHT.blue).line(
      front.map(([x, z], i): V3 => {
        const at = i / n;
        const y = 20 + (highs[i]! - 20) * t;
        return [x, Math.min(highs[i]!, y + 5 * Math.sin(at * 12 + k * 1.1) * (1 - t)), z - 0.35];
      }),
      0.2,
    );
  }
};

/** TAMBOUR: a round tower, ringed with light, a crown of columns on top. */
const tambour: Build = (kit, level) => {
  podium(kit, level, { wide: 96, deep: 62, hue: "gold", name: "TAMBOUR" });
  const [r, top, z] = [23, 136, 37];
  const n = steps(kit, level, 40);
  kit
    .of(panes([1.25, 0.86, 0.48], [2.7, 1.7, 0.8]))
    .walls(circle(0, z, r, n), { from: 12, to: top });
  const ring = (y: number, reach: number): V3[] =>
    [...circle(0, z, reach, n), circle(0, z, reach, n)[0]!].map(([x, d]): V3 => [x, y, d]);
  const storeys = level === 2 ? 4 : 9;
  for (let k = 1; k <= storeys; k++) {
    const y = 12 + ((top - 12) * k) / storeys;
    if (level < 2) slab(kit, circle(0, z, r + 0.9, n), y, 0.9);
    // Balconies between the rings.
    if (level === 0 && !kit.lean)
      for (const t of [0.25, 0.5, 0.75])
        slab(kit, circle(0, z, r + 0.6, n), y - (t * (top - 12)) / storeys, 0.35);
    kit.of(LIGHT.gold).line(ring(y + 0.2, r + 1), k === storeys ? 0.36 : 0.17);
  }
  // The crown: columns of light under a hovering roof.
  const columns = level === 2 ? 8 : 20;
  for (let i = 0; i < columns; i++) {
    const a = (i / columns) * TURN;
    const [x, d] = [Math.cos(a) * (r - 2), z + Math.sin(a) * (r - 2)];
    kit.of(LIGHT.white).line(
      [
        [x, top, d],
        [x, top + 10, d],
      ],
      0.24,
    );
  }
  slab(kit, circle(0, z, r + 3, n), top + 11.4, 1.4);
  kit.of(LIGHT.gold).line(ring(top + 11, r + 3.1), 0.32);
};

/** AGAVE: gardens on eleven terraces, each lit from under its edge. */
const agave: Build = (kit, level) => {
  podium(kit, level, { wide: 138, deep: 54, high: 11, hue: "mint", name: "AGAVE" });
  const tiers = 10;
  const wall = kit.of(panes([0.95, 0.9, 0.78], [2.6, 1.9, 1.1]));
  for (let k = 0; k < tiers; k++) {
    const [y, h] = [11 + k * 8.2, 8.2];
    const wide = 126 - k * 8.4;
    const [x, near] = [k * 2.6, 9 + k * 3.7];
    const deep = 56 - near;
    wall.walls(rect(x, near + deep / 2, wide, deep), { from: y, to: y + h - 0.6, top: false });
    slab(kit, rect(x, near + deep / 2, wide + 4, deep + 4), y + h, 0.6);
    const edge = near - 2.1;
    const [a, b] = [x - wide / 2 - 2, x + wide / 2 + 2];
    if (k % 3 === 2 || k === tiers - 1)
      kit.of(k % 2 ? LIGHT.mint : LIGHT.gold).line(
        [
          [a, y + h - 0.7, 56],
          [a, y + h - 0.7, edge],
          [b, y + h - 0.7, edge],
          [b, y + h - 0.7, 56],
        ],
        0.14,
      );
    // Hedges that hang over, with taller plants between.
    const green = kit.of(HEDGE);
    if (level === 2) green.box([x, y + h + 0.5, edge + 0.8], [wide, 1.3, 1.2]);
    else
      for (let i = 0; i < wide / 9; i++) {
        const at = a + 4 + i * 9 + ((i * 7 + k * 3) % 5);
        const tall = 0.8 + ((i * 5 + k) % 4) * 0.5;
        green.box([at, y + h + tall / 2 - 0.3, edge + 0.9], [5.4, tall + 0.7, 1.5]);
        if (level === 0 && (i + k) % 2 === 0)
          green.lathe(
            [at + 3.6, y + h, edge + 1.6],
            [
              [0, 0.1],
              [2.2, 0.12],
              [2.9, 1.5],
              [3.5, 0.05],
            ],
            5,
          );
      }
  }
};

/** ORBITA: a square tower that carries a ring as wide as a street; the ring turns, see `RING`. */
export const RING = { high: 98, radius: 31, z: 34 } as const;
const orbita: Build = (kit, level) => {
  podium(kit, level, { wide: 92, deep: 58, hue: "violet", name: "ORBITA" });
  const { high, z } = RING;
  const foot = rect(0, z, 34, 34);
  kit.of(panes([0.62, 0.6, 0.78], [1.9, 1.6, 2.4])).walls(foot, { from: 12, to: high - 9 });
  for (const [x, d] of foot) {
    const out: P2 = [x * 1.01, z + (d - z) * 1.01];
    kit.of(LIGHT.violet).line(
      [
        [out[0], 12, out[1]],
        [out[0], high - 9, out[1]],
      ],
      0.24,
    );
  }
  // The neck, and a dome over the ring's hub.
  const n = steps(kit, level, 24);
  kit.of(TRIM).lathe(
    [0, high - 9, z],
    [
      [0, 9],
      [7, 6.5],
      [13, 6.5],
    ],
    n,
  );
  kit.of(panes([0.9, 0.9, 1], [2.6, 2.2, 3])).lathe(
    [0, high + 4, z],
    [
      [0, 13],
      [5, 12],
      [10, 8.5],
      [13, 0.1],
    ],
    n,
  );
};
/** Its origin is the ring's own axis, so that it can turn. */
const ring: Build = (kit, level) => {
  const { high, radius } = RING;
  const n = steps(kit, level, 56);
  const round = (r: number, y: number, tilt = 0.12): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (i / n) * TURN;
      return [Math.cos(a) * r, high + y + Math.cos(a) * r * tilt, Math.sin(a) * r];
    });
  // A flat tube with rooms all round, leaning a little: that is how one sees it turn.
  const section: P2[] = [
    [radius - 5, -2.4],
    [radius, -3],
    [radius + 1.6, 0],
    [radius, 3],
    [radius - 5, 2.4],
    [radius - 5, -2.4],
  ];
  const wall = kit.of(panes([0.75, 0.75, 0.95], [2.6, 2, 3.4]));
  const steel = kit.of(TRIM);
  for (let k = 1; k < section.length; k++) {
    const [a, b] = [section[k - 1]!, section[k]!];
    const [low, up] = [round(a[0], a[1]), round(b[0], b[1])];
    const into = k === 2 || k === 3 ? wall : steel;
    into.grid([low.toReversed(), up.toReversed()], (r, i) => [(i / n) * 16, -r * 0.25]);
  }
  kit.of(LIGHT.violet).line(round(radius + 1.75, 0), 0.4);
  kit.of(LIGHT.blue).line(round(radius + 0.1, 3.1), 0.2);
  kit.of(LIGHT.blue).line(round(radius + 0.1, -3.1), 0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN;
    const at = (r: number): V3 => [Math.cos(a) * r, high + Math.cos(a) * r * 0.12, Math.sin(a) * r];
    steel.bar(at(6), at(radius - 4.8), 1.1);
  }
};

/** DUETT: two towers that lean towards each other and touch hands high above the street. */
const duett: Build = (kit, level) => {
  podium(kit, level, { wide: 118, deep: 52, hue: "rose", name: "DUETT" });
  const [top, z] = [148, 32];
  for (const side of [-1, 1] as const) {
    const [low, high] = [rect(side * 39, z, 25, 30), rect(side * 22, z, 20, 26)];
    kit
      .of(
        side < 0
          ? panes([1.2, 0.72, 0.62], [2.8, 1.5, 1])
          : panes([0.55, 0.78, 1.1], [1.6, 2, 2.6]),
      )
      .walls(low, { from: 12, to: top - (side < 0 ? 0 : 14), into: high });
    const roof = top - (side < 0 ? 0 : 14);
    const hue = kit.of(side < 0 ? LIGHT.rose : LIGHT.blue);
    low.forEach(([x, d], i) => {
      const [u, w] = high[i]!;
      hue.line(
        [
          [x, 12, d],
          [u, roof, w],
        ],
        0.26,
      );
    });
    hue.line(
      [...high, high[0]!].map(([x, d]): V3 => [x, roof + 0.2, d]),
      0.26,
    );
    // A stairway of light up the front.
    if (level < 2)
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        const [x, d] = [low[0]![0] * (1 - t) + high[0]![0] * t, 17.2 + 2 * t];
        const w = 25 - 5 * t;
        hue.line(
          [
            [x + 1, 12 + (roof - 12) * t, d - 0.4],
            [x + w * 0.45, 12 + (roof - 12) * t, d - 0.4],
          ],
          0.13,
        );
      }
  }
  // The bridge between them.
  kit.of(panes([0.9, 0.9, 0.95], [3.4, 2.8, 2])).box([0, 104, z], [36, 8.2, 14]);
  slab(kit, rect(0, z, 40, 17), 109, 0.9);
  kit.of(LIGHT.white).line(
    [
      [-16, 99.6, z - 7.2],
      [16, 99.6, z - 7.2],
    ],
    0.3,
  );
};

/** Its hollow side looks at the road: the middle stands furthest back. */
const flip = (p: readonly P2[]): P2[] => p.map(([x, d]): P2 => [x, 64 - d]);

/** LUNETTE: a crescent that opens to its lake, old stone below, five arcs of light above. */
const lunette: Build = (kit, level) => {
  const [r, thick, z] = [104, 21, 112];
  const n = steps(kit, level, 36);
  const arc = (reach: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = -Math.PI / 2 + (i / n - 0.5) * 1.5;
      return [Math.cos(a) * reach, z + Math.sin(a) * reach];
    });
  const [front, back] = [flip(arc(r)), flip(arc(r + thick))].map((p) => p) as [P2[], P2[]];
  const [inner, outer] = front[n >> 1]![1] < back[n >> 1]![1] ? [front, back] : [back, front];
  const top = (i: number): number => 86 + 18 * Math.sin((i / n) * Math.PI);
  const wall = kit.of(panes([1.08, 0.96, 0.76], [3, 2.1, 1.1]));
  const stone = kit.of(STONE);
  for (const [path, turned] of [
    [inner, false],
    [outer, true],
  ] as const) {
    const p = turned ? path.toReversed() : path;
    skin(stone, p, -4, () => 15, [4, 4]);
    skin(wall, p, 15, (i) => top(turned ? n - i : i));
  }
  for (const [i, turned] of [
    [0, true],
    [n, false],
  ] as const) {
    const ends = [inner[i]!, outer[i]!];
    skin(stone, turned ? ends.toReversed() : ends, -4, () => top(i), [4, 4]);
  }
  for (let i = 0; i < n; i++)
    kit.of(TRIM).facing(
      [
        [inner[i]![0], top(i), inner[i]![1]],
        [inner[i + 1]![0], top(i + 1), inner[i + 1]![1]],
        [outer[i + 1]![0], top(i + 1), outer[i + 1]![1]],
        [outer[i]![0], top(i), outer[i]![1]],
      ],
      [0, 1, 0],
    );
  for (let k = 0; k < (level === 2 ? 2 : 5); k++)
    kit.of(k % 2 ? LIGHT.white : LIGHT.gold).line(
      inner.map(([x, d], i): V3 => [
        x,
        15.5 + ((top(i) - 15) * k) / (level === 2 ? 1 : 4),
        d - 0.4,
      ]),
      0.2,
    );
  // Piers of stone from the ground to the roof, lit from below, with an arch of light at each foot.
  if (level < 2)
    for (let i = 0; i <= n; i += level || kit.lean ? 3 : 2) {
      const [x, d] = inner[i]!;
      stone.walls(rect(x, d - 0.3, 2, 1.5), { from: -4, to: top(i) + 1.5 });
    }
  const middle = inner[n >> 1]![1];
  write(kit.of(LIGHT.gold), "LUNETTE", 8, [0, 108, middle + 1]);
};

/** VELOUR: a square tower that turns a third of the way round as it climbs, its four edges drawn in light. */
const velour: Build = (kit, level) => {
  podium(kit, level, { wide: 88, deep: 56, hue: "rose", name: "VELOUR" });
  const [top, z] = [168, 34];
  const n = steps(kit, level, 26);
  const at = (t: number): P2[] => {
    const half = 21 - 6 * t;
    return circle(0, z, half * 1.1, 4, Math.PI / 4 + t * 2);
  };
  const wall = kit.of(panes([0.95, 0.5, 0.72], [2.6, 1.2, 1.9]));
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    const y = (t: number): number => 12 + (top - 12) * t;
    wall.walls(at(a), { from: y(a), to: y(b), into: at(b), top: i === n - 1 });
  }
  for (let k = 0; k < 4; k++)
    kit.of(k % 2 ? LIGHT.violet : LIGHT.rose).line(
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const [x, d] = at(i / n)[k]!;
        return [x * 1.02, 12 + ((top - 12) * i) / n, z + (d - z) * 1.02];
      }),
      0.32,
    );
  kit.of(STEEL).bar([0, top, z], [0, top + 22, z], 0.8);
  kit.of(LIGHT.red).lamp([0, top + 23, z], 0.7);
};

/** LANTERNE: five boxes of coloured paper, set one on the other a little out of line. */
const lanterne: Build = (kit, level) => {
  podium(kit, level, { wide: 90, deep: 54, hue: "red", name: "LANTERNE" });
  const papers: readonly (readonly [Rgb, Rgb, Hue])[] = [
    [[1.2, 0.5, 0.3], [4, 1.1, 0.5], "red"],
    [[1.2, 0.8, 0.4], [4, 2.3, 0.7], "gold"],
    [[0.6, 1, 0.8], [0.9, 3, 1.8], "mint"],
    [[0.5, 0.75, 1.2], [0.8, 1.9, 4], "blue"],
    [[0.9, 0.55, 1.1], [2.6, 1, 3.8], "violet"],
  ];
  papers.forEach(([tint, glow, hue], k) => {
    const y = 13 + k * 26;
    const [x, z] = [[0, 7, -6, 4, -2][k]!, 33 + [0, -4, 3, -5, 1][k]!];
    const size = 40 - k * 2.5;
    kit.of(DARK).box([x * 0.4, y + 0.8, 33], [22, 2.6, 22]);
    const box = rect(x, z, size, size);
    kit.of(panes(tint, glow)).walls(box, { from: y + 2, to: y + 25, bottom: true });
    const light = kit.of(LIGHT[hue]);
    for (const h of level === 2 ? [25] : [2, 25])
      light.line(
        [...box, box[0]!].map(([a, b]): V3 => [a, y + h, b]),
        0.24,
      );
    if (level < 2)
      for (const [a, b] of box)
        light.line(
          [
            [a, y + 2, b],
            [a, y + 25, b],
          ],
          0.14,
        );
  });
};

const crack = (k: number): number => [2, -7, 5, -3, 9, -1, 8, 0, 6, 12][k % 10]! + 3;

/** RIFT: a dark slab, split from top to bottom by a crack full of light. */
const rift: Build = (kit, level) => {
  podium(kit, level, { wide: 116, deep: 50, hue: "white", name: "RIFT" });
  const [top, near, far, half] = [138, 20, 44, 45];
  const n = kit.lean || level === 2 ? 5 : 9;
  const gap = (k: number): number => 2 + (k / n) * 6;
  const wall = kit.of(panes([0.34, 0.37, 0.44], [2, 1.7, 1.3]));
  const glow = kit.of(shine([7, 3, 9], [0.8, 0.7, 0.9]));
  const edge = kit.of(LIGHT.white);
  const y = (k: number): number => 12 + ((top - 12) * k) / n;
  for (let k = 0; k < n; k++) {
    const [a, b] = [crack(k), crack(k + 1)];
    const block = (at: number, to: number, side: -1 | 1): P2[][] =>
      [at, to].map((x, i) => [
        [side * half, near],
        [x + side * gap(k + i), near],
        [x + side * gap(k + i), far],
        [side * half, far],
      ]);
    for (const side of [-1, 1] as const) {
      const [low, high] = block(a, b, side) as [P2[], P2[]];
      wall.walls(low, { from: y(k), to: y(k + 1), into: high, top: k === n - 1 });
      edge.line(
        [
          [low[1]![0], y(k), near - 0.2],
          [high[1]![0], y(k + 1), near - 0.2],
        ],
        0.2,
      );
    }
    // What burns inside.
    glow.facing(
      [
        [a - gap(k), y(k), near + 7],
        [a + gap(k), y(k), near + 7],
        [b + gap(k + 1), y(k + 1), near + 7],
        [b - gap(k + 1), y(k + 1), near + 7],
      ],
      [0, 0, -1],
    );
  }
};

/** CORALLO: three round towers grown together, wrapped in balconies that swing in and out. */
const corallo: Build = (kit, level) => {
  podium(kit, level, { wide: 112, deep: 58, hue: "rose", name: "CORALLO" });
  const n = steps(kit, level, 26);
  const towers = [
    [-30, 38, 17, 76],
    [2, 34, 20, 128],
    [35, 40, 16, 101],
  ] as const;
  towers.forEach(([x, z, r, top], t) => {
    kit
      .of(panes([1.15, 0.78, 0.68], [2.8, 1.7, 1.2]))
      .walls(circle(x, z, r, n), { from: 12, to: top });
    const every = level === 0 && !kit.lean ? 5.1 : level === 2 ? 26 : 12.3;
    for (let y = 16.1, k = 0; y < top; y += every, k++) {
      const out = circle(x, z, r, n).map(([a, b], i): P2 => {
        const reach = 1.05 + 0.05 * Math.sin((i / n) * TURN * 3 + y * 0.09 + t);
        return [x + (a - x) * reach, z + (b - z) * reach];
      });
      slab(kit, out, y, level === 0 ? 0.9 : 1.6);
      if (k % (level === 0 && !kit.lean ? 5 : 2) === 0)
        kit.of(k % 2 ? LIGHT.rose : LIGHT.gold).line(
          [...out, out[0]!].map(([a, b]): V3 => [a, y + 0.1, b]),
          0.14,
        );
    }
    kit.of(LIGHT.rose).line(
      [...circle(x, z, r + 0.6, n), circle(x, z, r + 0.6, n)[0]!].map(([a, b]): V3 => [
        a,
        top + 0.2,
        b,
      ]),
      0.32,
    );
  });
};

/** A sign at the kerb, to be read by those who drive: a hotel's name from top to bottom, and screens beside it. */
const marquee =
  (brand: number, hue: Hue, name: string): Build =>
  (kit, level) => {
    const [deep, thick, foot] = [14, 1.5, 5];
    const high = 2.7;
    const top = foot + (name.length * 8 * high) / 6 + 1.6;
    kit.of(STONE).box([0, foot / 2 - 1, deep / 2], [2.4, foot + 2, deep * 0.7]);
    kit.of(DARK).box([0, (top + foot) / 2, deep / 2], [thick, top - foot, deep]);
    const light = kit.of(LIGHT[hue]);
    const screens = kit.of(lit);
    for (const side of [-1, 1] as const) {
      const x = side * (thick / 2 + 0.06);
      // As one reads it the word stands on the side of the road.
      write(light, name, high, [x * 1.1, foot + 1.1, 1.9], [0, -side], { stacked: true });
      const [left, right] = side > 0 ? [deep - 0.5, 3.9] : [3.9, deep - 0.5];
      const tall = Math.abs(left - right) / 4;
      const rows = level === 2 ? 1 : Math.floor((top - foot - 1) / (tall + 0.35));
      for (let k = 0; k < rows; k++) {
        const y = level === 2 ? foot + 0.8 : foot + 0.6 + k * (tall + 0.35);
        const up = level === 2 ? top - 0.8 : y + tall;
        screens.face(
          [
            [x, y, left],
            [x, y, right],
            [x, up, right],
            [x, up, left],
          ],
          printed(Print.sponsor((brand + k * 3) % 8)),
        );
      }
      light.line(
        [
          [x, foot, 0.1],
          [x, top, 0.1],
          [x, top, deep - 0.1],
          [x, foot, deep - 0.1],
        ],
        0.12,
      );
    }
  };

/** An arch over the whole road: two ribs of steel, a net of light between them. x runs across the road. */
export const ARCH = { half: 34, high: 46, wide: 9 } as const;
const arch: Build = (kit, level) => {
  const { half, high, wide } = ARCH;
  const n = steps(kit, level, 40);
  const at = (t: number, z: number, grow = 0): V3 => {
    const a = Math.PI * t;
    return [
      -Math.cos(a) * (half + grow),
      -1 + Math.sin(a) ** 0.8 * (high + grow),
      z * (0.45 + 0.55 * Math.abs(Math.cos(a))),
    ];
  };
  const run = (z: number, grow = 0): V3[] =>
    Array.from({ length: n + 1 }, (_, i) => at(i / n, z, grow));
  const steel = kit.of(TRIM);
  for (const z of [-wide / 2, wide / 2]) {
    steel.bars(run(z), 1.1, 1.5);
    kit.of(z < 0 ? LIGHT.rose : LIGHT.blue).line(run(z * 1.16, 0.9), 0.3);
    kit.of(z < 0 ? LIGHT.gold : LIGHT.violet).line(run(z * 1.16, -0.9), 0.2);
    for (const x of [-half, half]) kit.of(STONE).box([x, 0.4, z], [4, 3.4, 4]);
  }
  const net = kit.of(LIGHT.white);
  const cells = level === 2 ? 12 : 26;
  for (let i = 1; i < cells; i++) {
    const [a, b] = [i / cells, (i + 1) / cells];
    net.line([at(a, -wide / 2), at(Math.min(1, b), wide / 2)], 0.09);
    if (level < 2) net.line([at(a, wide / 2), at(Math.min(1, b), -wide / 2)], 0.09);
  }
};

/** The great wheel: legs and platform here, the rim in a model of its own around its hub, so that it can turn. */
export const GREAT_WHEEL = { hub: 68, radius: 60, cabins: 24 } as const;
const wheel: Build = (kit) => {
  const { hub } = GREAT_WHEEL;
  const steel = kit.of(TRIM);
  for (const z of [-1, 1])
    for (const x of [-1, 1]) {
      steel.bar([x * 27, -2, z * 13], [0, hub, z * 3.2], 1.6);
      kit.of(LIGHT.blue).line(
        [
          [x * 27, 1, z * 14],
          [0, hub, z * 4.2],
        ],
        0.16,
      );
    }
  steel.bar([0, hub, -5], [0, hub, 5], 3, 3, true);
  kit.of(STONE).box([0, 1, 0], [40, 5, 17]);
  kit.of(LIGHT.rose).line(
    [
      [-20, 3.6, -8.6],
      [20, 3.6, -8.6],
    ],
    0.16,
  );
};
const rim: Build = (kit, level) => {
  const { radius, cabins } = GREAT_WHEEL;
  const n = steps(kit, level, 72);
  const round = (r: number, z: number): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => [
      Math.sin((i / n) * TURN) * r,
      Math.cos((i / n) * TURN) * r,
      z,
    ]);
  const steel = kit.of(TRIM);
  for (const z of [-1.7, 1.7]) {
    steel.bars(round(radius, z), 0.5, 0.7);
    kit.of(LIGHT.rose).line(round(radius + 0.7, z), 0.26);
    kit.of(LIGHT.blue).line(round(radius - 3, z), 0.13);
  }
  for (let i = 0; i < cabins; i++) {
    const a = (i / cabins) * TURN;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    for (const z of [-1.7, 1.7])
      kit.of(i % 2 ? LIGHT.violet : LIGHT.rose).line(
        [
          [s * 2, c * 2, z * 2.4],
          [s * radius, c * radius, z],
        ],
        i % 2 ? 0.05 : 0.1,
      );
    // Round cabins outside of the rim, all of glass: which way is up one does not see.
    const m: V3 = [s * (radius + 3.6), c * (radius + 3.6), 0];
    const sides = level === 0 && !kit.lean ? 10 : 5;
    const cabin = kit.of(shine([3.4, 2.7, 1.7], [0.5, 0.5, 0.52]));
    cabin.lathe(
      m,
      [
        [-2.3, 0.1],
        [-1.6, 1.7],
        [0, 2.4],
        [1.6, 1.7],
        [2.3, 0.1],
      ],
      sides,
    );
  }
};

const brim = ([x, z]: P2): V3 => [x, 0.75, z];

/** The lake before LUNETTE: a kerb of stone, dark water, lamps along its edge. The jets are models of their own and dance. */
export const LAKE = { wide: 124, deep: 44 } as const;
const lake: Build = (kit, level) => {
  const { wide, deep } = LAKE;
  const edge = (grow: number): P2[] =>
    circle(0, 0, 1, level === 2 ? 16 : 36).map(([x, z]): P2 => {
      // Between an ellipse and a rectangle.
      const k = (Math.abs(x) ** 3.2 + Math.abs(z) ** 3.2) ** (-1 / 3.2);
      return [x * k * (wide / 2 + grow), deep / 2 + z * k * (deep / 2 + grow)];
    });
  const stone = kit.of(STONE);
  stone.walls(edge(1.1), { from: -3, to: 0.75, top: false });
  stone.walls(edge(0).toReversed(), { from: 0.2, to: 0.75, top: false });
  const [a, b] = [edge(0), edge(1.1)];
  a.forEach((p, i) => {
    const j = (i + 1) % a.length;
    stone.facing([brim(p), brim(a[j]!), brim(b[j]!), brim(b[i]!)], [0, 1, 0]);
  });
  kit.of(WATER).flat(edge(0.1), 0.45);
  kit.of(LIGHT.gold).line(
    [...a, a[0]!].map(([x, z]): V3 => [x, 0.72, z]),
    0.05,
  );
};
const WATER = paint([0.012, 0.03, 0.045], 0.04);
/** A jet ten metres high at size 1: threads of lit water that rise together and fall apart. */
const jet: Build = (kit, level) => {
  const threads = level === 0 && !kit.lean ? 14 : level === 2 ? 2 : 6;
  const parts = level === 0 ? 7 : 4;
  // Lit from below: gold at the foot, pale on the way up, nearly dark where it falls.
  const water = WET.map((w) => kit.of(w));
  const cuts = parts === 7 ? [0, 2, 4, 7] : [0, 1, 2, 4];
  for (let i = 0; i < threads; i++) {
    const turn = i * 2.39996;
    const wide = 0.25 + 1.5 * Math.sqrt((i + 0.5) / threads);
    const high = 10 * (1 - (0.32 * ((i * 7) % threads)) / threads);
    const path = Array.from({ length: parts + 1 }, (_, k): V3 => {
      // Up in a quarter of its way out, then down.
      const t = (k / parts) * 1.35;
      const out = wide * t ** 1.6 * 0.8;
      return [Math.cos(turn) * out, high * (1 - (1 - t) ** 2) + 0.4, Math.sin(turn) * out];
    });
    water.forEach((w, k) => w.line(path.slice(cuts[k]!, cuts[k + 1]! + 1), 0.035 + 0.02 * (i % 3)));
  }
};
const WET = [neon([3.4, 2.3, 1.1]), neon([1.1, 1.05, 0.95]), neon([0.34, 0.42, 0.52])];

/** A ball of sparks, 30 m wide at size 1, for the end of a race. */
const firework =
  (hue: Hue): Build =>
  (kit, level) => {
    const many = level === 2 || kit.lean ? 60 : 130;
    const light = kit.of(LIGHT[hue]);
    for (let i = 0; i < many; i++) {
      const y = 1 - (2 * (i + 0.5)) / many;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const far = 15 * (i % 3 ? 1 : 0.62);
      light.lamp([Math.cos(a) * r * far, y * far, Math.sin(a) * r * far], 0.24);
    }
  };

/** On its way down to the runway: a dark body, a row of windows, lamps at nose and wings. It flies along -z. */
const airliner: Build = (kit) => {
  const body = kit.of(paint([0.5, 0.52, 0.55], 0.4, 0.3));
  body.pipe(
    [
      [0, 0, -19],
      [0, 0, 16],
      [0, 1.5, 21],
    ],
    2,
    8,
  );
  body.facing(
    [
      [-2, -0.6, -4],
      [2, -0.6, -4],
      [18, 0.4, 9],
      [-18, 0.4, 9],
    ],
    [0, 1, 0],
  );
  body.facing(
    [
      [-2, -0.6, -4],
      [2, -0.6, -4],
      [18, 0.4, 9],
      [-18, 0.4, 9],
    ],
    [0, -1, 0],
  );
  for (const x of [-1, 1] as const)
    body.facing(
      [
        [0, 1, 14],
        [0, 8, 20],
        [0, 8, 23],
        [0, 1, 20],
      ],
      [x, 0, 0],
    );
  for (const x of [-2.03, 2.03])
    kit.of(LIGHT.gold).line(
      [
        [x, 0.5, -16],
        [x, 0.5, 14],
      ],
      0.1,
    );
  for (const [x, y, z] of [
    [-3, -1, -7],
    [3, -1, -7],
    [0, -2, -17],
  ] as const)
    kit.of(neon([40, 38, 34])).lamp([x, y, z], 0.5);
  kit.of(LIGHT.red).lamp([-18, 0.6, 9], 0.3);
  kit.of(LIGHT.mint).lamp([18, 0.6, 9], 0.3);
};

/** Two floors of glass on top of a garage, fifteen metres wide, terraces before them, strings of bulbs over the roof. */
const club: Build = (kit, level) => {
  const half = 7.5;
  const base = 12.5;
  const room = kit.of({ ...HALLS, emissive: [3.4, 2.5, 1.6], repeat: ROOMS });
  for (const [k, near] of [
    [0, 0.6],
    [1, 2.6],
  ] as const) {
    const y = base + k * 4.4;
    const wall = (shape: Shape, path: readonly P2[]): void => skin(shape, path, y, () => y + 4.1);
    wall(room, [
      [-half, near],
      [half, near],
    ]);
    wall(room, [
      [half, 16.5],
      [-half, 16.5],
    ]);
    wall(kit.of(TRIM), [
      [-half, 16.5],
      [-half, near],
    ]);
    wall(kit.of(TRIM), [
      [half, near],
      [half, 16.5],
    ]);
    slab(kit, rect(0, (near - 2.4 + 17) / 2, half * 2, 17 - near + 2.4), y + 4.4, 0.3);
    const rail = near - 2.35;
    kit.of(k ? LIGHT.rose : LIGHT.violet).line(
      [
        [-half, y + 4.2, rail - 0.1],
        [half, y + 4.2, rail - 0.1],
      ],
      0.09,
    );
    if (level < 2) kit.of(STEEL).bar([-half, y + 5.4, rail], [half, y + 5.4, rail], 0.05);
  }
  if (level === 2) return;
  // Bulbs on wires from mast to mast, and guests.
  const top = base + 8.8;
  const n = level ? 5 : 10;
  for (const z of [2, 8, 14]) {
    kit.of(STEEL).bar([-half, top, z], [-half, top + 3.4, z], 0.07);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      kit.of(LIGHT.gold).lamp([-half + t * half * 2, top + 3.4 - 2.4 * t * (1 - t), z], 0.06);
    }
  }
  if (kit.lean) return;
  for (let i = 0; i < 22; i++) {
    const [x, z] = [-6.8 + ((i * 5.7) % 13.6), 0.7 + ((i * i * 1.3) % 12)];
    kit
      .of(i % 3 ? DARK : TRIM)
      .box([x, top + 0.62, z], [0.44, 1.24, 0.26])
      .box([x, top + 1.45, z], [0.2, 0.26, 0.2]);
  }
};

const model = (
  build: Build,
  tos: readonly number[] = [260, 800, 9000],
  castsShadow = false,
): Model => ({
  levels: tos.map((to, i) => ({
    to,
    build: (kit: Kit) => build(kit, (3 - tos.length + i) as Level),
  })),
  castsShadow,
});
/** By name; the first ten are hotels. */
export const BOULEVARD: Readonly<Record<string, Model>> = {
  "hotel-swell": model(swell),
  "hotel-tambour": model(tambour),
  "hotel-agave": model(agave),
  "hotel-orbita": model(orbita),
  "hotel-duett": model(duett),
  "hotel-lunette": model(lunette),
  "hotel-velour": model(velour),
  "hotel-lanterne": model(lanterne),
  "hotel-rift": model(rift),
  "hotel-corallo": model(corallo),
  "orbita-ring": model(ring),
  "marquee-swell": model(marquee(0, "blue", "SWELL"), [320, 2500]),
  "marquee-tambour": model(marquee(1, "gold", "TAMBOUR"), [320, 2500]),
  "marquee-agave": model(marquee(2, "mint", "AGAVE"), [320, 2500]),
  "marquee-duett": model(marquee(4, "rose", "DUETT"), [320, 2500]),
  "marquee-velour": model(marquee(5, "violet", "VELOUR"), [320, 2500]),
  "marquee-rift": model(marquee(7, "white", "RIFT"), [320, 2500]),
  "pits-club": model(club, [200, 600, 3000]),
  "light-arch": model(arch),
  "great-wheel": model(wheel),
  "great-wheel-rim": model(rim),
  "fountain-lake": model(lake),
  "fountain-jet": model(jet, [110, 300, 1800]),
  "firework-gold": model(firework("gold"), [500, 4000]),
  "firework-rose": model(firework("rose"), [500, 4000]),
  "firework-blue": model(firework("blue"), [500, 4000]),
  airliner: model(airliner, [9000]),
};
