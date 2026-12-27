/**
 * What stands only beside the road through the hill country: a lookout of crossed timbers, an open-air stage, a water tower, a windpump with
 * its tank, cattle fences, and the city's towers far away. Of our own design.
 */
import type { P2, V3 } from "@vektor/shell/shape";
import {
  cast,
  CLADDING,
  DARK,
  GREY,
  type Kit,
  type Model,
  paint,
  PANE,
  STEEL,
  type Stuff,
  WHITE,
  WIRE,
} from "../kit";

type Level = 0 | 1 | 2;
const TURN = Math.PI * 2;
const lamps = (emissive: Stuff["emissive"], baseColor: Stuff["baseColor"]): Stuff => ({
  baseColor,
  roughness: 0.5,
  emissive: emissive!,
  atNight: true,
});
const OAK = paint([0.4, 0.215, 0.09], 0.72);
const DARK_OAK = paint([0.2, 0.1, 0.045], 0.75);
const RUST = paint([0.2, 0.075, 0.035], 0.8);
const LIMESTONE = cast([0.62, 0.55, 0.42]);
const CROWN = lamps([7, 4.4, 1.9], [0.62, 0.5, 0.34]);
const BLUE = paint([0.03, 0.09, 0.24], 0.45);

/** Metres. The lookout's timbers are straight: they lean around its axis, so its waist is narrow. It stands `back` behind its origin. */
export const LOOKOUT = {
  foot: 6.2,
  waist: 2.9,
  head: 6.4,
  deck: 28,
  top: 34.5,
  back: 8,
  timbers: 16,
} as const;

function lookout(kit: Kit, level: Level): void {
  const { foot, waist, head, deck, top, back, timbers } = LOOKOUT;
  const oak = kit.of(OAK);
  const far = level === 2;
  // Radius of the hyperboloid: narrowest at two thirds of its height.
  const neck = deck * 0.62;
  const radius = (y: number): number => {
    const t = y < neck ? (neck - y) / neck : (y - neck) / (top - neck);
    const end = y < neck ? foot : head;
    return Math.sqrt(waist ** 2 + (end ** 2 - waist ** 2) * t * t);
  };
  const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, back + Math.sin(a) * r];
  const ring = (r: number, y: number, n: number): V3[] =>
    Array.from({ length: n + 1 }, (_, i) => at((i / n) * TURN, r, y));
  // A straight line on it: with height y the angle goes as the arc tangent of the distance from the neck.
  const lean = (y: number): number => {
    const t = y < neck ? (y - neck) / neck : (y - neck) / (top - neck);
    const end = y < neck ? foot : head;
    return Math.atan((t * Math.sqrt(end ** 2 - waist ** 2)) / waist);
  };
  const steps = level ? 2 : 3;
  const n = far ? timbers / 2 : timbers;
  for (let i = 0; i < n; i++)
    for (const way of [-1, 1]) {
      const a = (i / n) * TURN;
      const path = [
        ...Array.from({ length: steps }, (_, k) => (k / steps) * neck),
        ...Array.from({ length: steps + 1 }, (_, k) => neck + (k / steps) * (top - neck)),
      ].map((y) => at(a + way * lean(y), radius(y) + way * 0.13, y === 0 ? -1.5 : y));
      oak.bars(path, far ? 0.42 : 0.26, far ? 0.42 : 0.34);
    }
  const coarse = level > 0 || kit.lean;
  const sides = far ? 12 : coarse ? 18 : 32;
  const steel = kit.of(STEEL);
  if (!far)
    for (const y of level ? [5, 15, 24.5] : [5, 10, 15, 20, 24.5])
      steel.bars(ring(radius(y), y, sides), 0.12, 0.18);
  // The lift's shaft in rusty steel, and the stairs that wind around it.
  kit.of(RUST).lathe(
    [0, 0, back],
    [
      [-0.5, 1.15],
      [deck, 1.15],
    ],
    far ? 6 : 12,
  );
  if (!far) {
    const turns = 5.5;
    const count = coarse ? 44 : 110;
    const flight = (r: number, up: number): V3[] =>
      Array.from({ length: count + 1 }, (_, i) =>
        at((i / count) * TURN * turns, r, (i / count) * deck + up),
      );
    kit.of(DARK_OAK).bars(flight(1.85, -0.12), 1.2, 0.16);
    if (!coarse) steel.bars(flight(2.42, 0.95), 0.05);
  }
  // Two decks: the upper one wide, with a rail of glass.
  const deckAt = (y: number, r: number): void => {
    kit.of(DARK_OAK).lathe(
      [0, y, back],
      [
        [-0.5, r * 0.55],
        [-0.12, r],
        [0, r],
        [0, 0.05],
      ],
      sides,
    );
    if (far) return;
    const pane = kit.of(PANE);
    pane.lathe(
      [0, y, back],
      [
        [0.1, r - 0.1],
        [1.05, r - 0.1],
      ],
      sides,
    );
    steel.bars(ring(r - 0.1, y + 1.12, sides), 0.09);
  };
  deckAt(deck, 5.4);
  if (!far) deckAt(deck - 6, 3.6);
  // The crown: a ring of light under a flat hat of timber that lets the sky through.
  kit.of(CROWN).bars(ring(head + 0.1, top - 0.2, sides), 0.5, 0.42);
  oak.bars(ring(head + 0.45, top + 0.16, sides), 0.3, 0.3);
  const ribs = far ? 8 : timbers;
  for (let i = 0; i < ribs; i++) {
    const a = ((i + 0.5) / ribs) * TURN;
    oak.bar(at(a, 1.4, top + 0.9), at(a, head + 1.5, top + 0.35), 0.2, 0.36, true);
  }
  steel.bar([0, deck, back], [0, top + 4.6, back], 0.16);
  // Its foot: a disc of pale stone, and a hut for the tickets.
  kit.of(LIMESTONE).lathe(
    [0, 0, back],
    [
      [-1.5, 8],
      [0.35, 8],
      [0.35, 0.1],
    ],
    far ? 10 : 24,
  );
  if (level) return;
  kit.of(OAK).box([-8.6, 1.4, 1.5], [3.6, 3.4, 2.6], false);
  kit.of(DARK).box([-8.6, 3.2, 1.3], [4.6, 0.22, 3.8]);
}

/** A shell of white sheet over the stage, open to the front. */
const STAGE = { wide: 26, deep: 15, high: 12.5 } as const;
function stage(kit: Kit, level: Level): void {
  const { wide, deep, high } = STAGE;
  const far = level === 2;
  const n = far ? 8 : level ? 14 : 24;
  // Arches that get lower and narrower towards the back, the front one leaning out over the people.
  const arch = (t: number, grow = 0): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = Math.PI * (i / n);
      const [w, h] = [(wide / 2 + 2.5) * (1 - 0.34 * t) + grow, high * (1 - 0.42 * t) + grow];
      const x = -Math.cos(a) * w;
      const y = Math.sin(a) ** 0.72 * h;
      return [x, y, -3.2 * Math.sin(a) * (1 - t) + deep * t];
    });
  const rows = far ? 3 : 6;
  const skin = Array.from({ length: rows + 1 }, (_, r) => arch(r / rows));
  const shell = Array.from({ length: rows + 1 }, (_, r) => arch(r / rows, 0.18));
  kit.of(WHITE).grid(shell);
  kit.of(OAK).grid(skin.toReversed());
  const ribs = kit.of(STEEL);
  ribs.bars(arch(0, 0.12), 0.4, 0.4);
  if (!far) for (let r = 1; r <= rows; r++) ribs.bars(arch(r / rows, 0.24), 0.14, 0.14);
  // The floor, and the wall behind with the big screen.
  kit.of(LIMESTONE).box([0, 0.1, deep / 2 - 1.5], [wide + 3, 2.6, deep + 3]);
  const back = arch(1).map(([x, y]): V3 => [x, y, deep - 0.05]);
  kit.of(DARK).facing(back, [0, 0, -1]);
  kit.of(CLADDING).facing(
    back.map(([x, y]): V3 => [x * 1.01, y * 1.01, deep + 0.2]),
    [0, 0, 1],
  );
  kit.of(lamps([1.6, 2.4, 5], [0.05, 0.12, 0.26])).box([0, 4.6, deep - 0.4], [12, 4.4, 0.2], false);
  if (far) return;
  // A beam with lamps under the front arch, towers of loudspeakers at its sides.
  const grey = kit.of(GREY);
  grey.bar([-9.5, 9, 0.6], [9.5, 9, 0.6], 0.35, 0.5, true);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.1;
    kit.of(DARK).box([x, 8.4, 0.5], [0.4, 0.5, 0.5]);
    kit.of(CROWN).box([x, 8.12, 0.45], [0.3, 0.08, 0.36]);
  }
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 + 4.6);
    for (const [a, b] of [
      [-0.9, 0],
      [0.9, 0],
      [-0.9, 1.8],
      [0.9, 1.8],
    ] as const)
      grey.bar([x + a, -1, b], [x + a, 10.5, b], 0.14);
    for (let y = 1.5; y < 10; y += 1.8) {
      grey.bar([x - 0.9, y, 0], [x + 0.9, y + 1.8, 0], 0.07);
      if (!level) grey.bar([x + 0.9, y, 1.8], [x - 0.9, y + 1.8, 1.8], 0.07);
    }
    for (let k = 0; k < 7; k++)
      kit.of(DARK).box([x, 9.4 - k * 0.62, -0.5 + k * k * 0.018], [1.7, 0.56, 0.9]);
    grey.box([x, 10.6, 0.9], [2.3, 0.3, 2.3]);
  }
  // Rows of stone benches in arcs before it.
  for (let r = 0; r < 7; r++) {
    const radius = 15 + r * 2.6;
    const m = level ? 6 : 12;
    for (const [from, to] of [
      [0.66, 1.48],
      [1.66, 2.48],
    ] as const) {
      const path = Array.from({ length: m + 1 }, (_, i): V3 => {
        const a = from + ((to - from) * i) / m;
        return [Math.cos(a) * radius, 0.22 + r * 0.05, 8 - Math.sin(a) * radius];
      });
      kit.of(LIMESTONE).bars(path, 0.55, 0.46);
    }
  }
}

function waterTower(kit: Kit, level: Level): void {
  const sides = level === 2 ? 12 : level ? 20 : 36;
  const z = 7;
  const profile = (list: readonly P2[], stuff: Stuff): void => {
    kit.of(stuff).lathe([0, 0, z], list, sides);
  };
  profile(
    [
      [-1.5, 4.6],
      [0, 4.4],
      [2.5, 2.7],
      [6, 2],
      [25, 1.9],
      [29, 2.7],
      [31.5, 5],
      [33.4, 7.4],
      [34.6, 8.5],
    ],
    WHITE,
  );
  profile(
    [
      [34.6, 8.5],
      [36, 8.95],
      [37.4, 8.95],
      [38.8, 8.5],
    ],
    BLUE,
  );
  profile(
    [
      [38.8, 8.5],
      [40.6, 7],
      [42, 4.6],
      [42.8, 2],
      [43, 0.05],
    ],
    WHITE,
  );
  if (level === 2) return;
  kit.of(STEEL).lathe(
    [0, 43, z],
    [
      [0, 1.1],
      [1, 1.1],
    ],
    10,
  );
  kit.of(DARK).box([0, 1.1, z - 3.95], [1.3, 2.6, 0.6], false);
}

/** The wheel that pumps for the cattle, on its lattice, over a round tank. */
function windpump(kit: Kit, level: Level): void {
  const steel = kit.of(STEEL);
  const [high, foot] = [11, 1.5];
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      steel.bar([x * foot, -1, z * foot], [x * 0.12, high, z * 0.12], level ? 0.13 : 0.08);
  if (!level)
    for (let y = 0; y < 9; y += 2.2) {
      const [a, b] = [foot * (1 - y / high) + 0.1, foot * (1 - (y + 2.2) / high) + 0.1];
      for (const s of [-1, 1]) {
        steel.bar([-a, y, s * a], [b, y + 2.2, s * b], 0.045);
        steel.bar([s * a, y, a], [s * b, y + 2.2, -b], 0.045);
      }
    }
  const hub: V3 = [0, high + 0.2, -0.6];
  const blades = level ? 9 : 18;
  for (let i = 0; i < blades; i++) {
    const at = (r: number, a: number, z: number): V3 => [
      Math.cos(a) * r,
      hub[1] + Math.sin(a) * r,
      hub[2] + z,
    ];
    const [a, b] = [(i / blades) * TURN, ((i + 0.68) / blades) * TURN];
    const blade = [at(0.55, a, 0), at(0.55, b, 0.1), at(1.75, b, 0.28), at(1.75, a, -0.05)];
    steel.facing(blade, [0, 0, -1]);
    steel.facing(blade, [0, 0, 1]);
  }
  const red = kit.of(paint([0.42, 0.03, 0.025], 0.6));
  steel.bar(hub, [0, high + 0.2, 2.2], 0.07);
  for (const out of [-1, 1])
    red.facing(
      [
        [0, high - 0.35, 2],
        [0, high + 0.75, 2],
        [0, high + 1.1, 3.4],
        [0, high - 0.7, 3.4],
      ],
      [out, 0, 0],
    );
  const tank = kit.of(CLADDING);
  tank.lathe(
    [5.4, 0, 0.5],
    [
      [-1, 2.3],
      [0.9, 2.3],
      [0.9, 2.2],
      [0.6, 2.2],
    ],
    level ? 10 : 20,
  );
  kit.of(PANE).lathe(
    [5.4, 0, 0.5],
    [
      [0.7, 2.2],
      [0.7, 0.05],
    ],
    level ? 10 : 20,
  );
}

/** Metres of one piece of the cattle fence. */
export const FENCE_BAY = 12;
function fence(kit: Kit, level: Level): void {
  const post = kit.of(DARK_OAK);
  for (let i = 0; i < 4; i++) {
    const x = -FENCE_BAY / 2 + 1.5 + i * 3;
    post.box([x, 0.2, 0], [0.13, i ? 2 : 2.3, 0.13]);
  }
  if (level) return;
  for (const y of [0.35, 0.65, 0.95, 1.18])
    kit.of(WIRE).line(
      [
        [-FENCE_BAY / 2, y, -0.08],
        [FENCE_BAY / 2, y, -0.08],
      ],
      0.006,
    );
}

/** The city on the horizon, in its true size and 18 km away: x, metres wide, high, crown. */
const TOWERS: readonly (readonly [number, number, number, 0 | 1 | 2])[] = [
  [-900, 46, 92, 0],
  [-780, 60, 118, 0],
  [-640, 40, 150, 1],
  [-560, 52, 128, 0],
  [-430, 44, 210, 2],
  [-350, 58, 164, 0],
  [-262, 38, 258, 1],
  [-170, 54, 176, 0],
  [-96, 40, 312, 2],
  [0, 62, 196, 0],
  [84, 42, 232, 1],
  [160, 50, 286, 0],
  [246, 60, 152, 0],
  [330, 40, 208, 2],
  [420, 56, 134, 0],
  [540, 44, 172, 1],
  [660, 66, 104, 0],
  [810, 50, 122, 0],
  [980, 58, 84, 0],
];
function skyline(kit: Kit): void {
  const glass = kit.of(lamps([0.5, 0.42, 0.28], [0.2, 0.25, 0.3]));
  const stone = kit.of(paint([0.42, 0.4, 0.36], 0.8));
  TOWERS.forEach(([x, wide, high, crown], i) => {
    const shape = i % 3 ? glass : stone;
    const z = ((i * 137) % 400) - 200;
    const body = crown ? high * 0.86 : high;
    shape.box([x, body / 2 - 60, z], [wide, body + 120, wide * 0.9]);
    if (crown === 1) shape.box([x, high * 0.93, z], [wide * 0.6, high * 0.14, wide * 0.55]);
    if (crown === 2)
      shape.lathe(
        [x, body, z],
        [
          [0, wide * 0.6],
          [high * 0.14, 0.5],
        ],
        4,
      );
  });
}

const levels = (to: readonly number[], build: (kit: Kit, level: Level) => void): Model => ({
  levels: to.map((end, level) => ({ to: end, build: (kit) => build(kit, level as Level) })),
});
export const HILL_COUNTRY: Readonly<Record<string, Model>> = {
  lookout: levels([240, 700, 6000], lookout),
  stage: levels([200, 550, 3500], stage),
  "water-tower": levels([200, 700, 6000], waterTower),
  windpump: levels([120, 900], windpump),
  "cattle-fence": { ...levels([110, 350], fence), castsShadow: false },
  // Phones show it to 0.6 of this.
  skyline: { levels: [{ to: 60000, build: skyline }], castsShadow: false },
};
