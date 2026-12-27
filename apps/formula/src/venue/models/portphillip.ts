/**
 * What belongs to a park around a lake in a warm city: dinghies and rowing eights on the water, black swans, a boathouse with its jetty, a
 * cricket ground behind a white picket fence, white marquees and food trucks. All of our own design.
 */
import { circle, type P2, rect, type Shape, type V3 } from "@vektor/shell/shape";
import {
  CAST,
  DARK,
  GREY,
  type Kit,
  line,
  type Model,
  paint,
  PANE,
  sheet,
  STEEL,
  WHITE,
} from "../kit";
import { dice } from "../plan";
import { DEEP } from "./river";

const TURN = Math.PI * 2;
type Level = 0 | 1;
const levels = (to: readonly number[], build: (kit: Kit, level: Level) => void): Model => ({
  levels: to.map((end, level) => ({ to: end, build: (kit) => build(kit, level as Level) })),
});
const distant = (model: Model): Model => ({ ...model, castsShadow: false });

const CLOTH = paint([0.82, 0.81, 0.77], 0.85);
const TIMBER = paint([0.2, 0.15, 0.105], 0.85);
const DECKING = paint([0.3, 0.245, 0.185], 0.9);
const BLACK = paint([0.011, 0.011, 0.012], 0.62);
const BEAK = paint([0.62, 0.035, 0.02], 0.4);
const SKIN = paint([0.42, 0.24, 0.16], 0.7);
const NAVY = paint([0.012, 0.03, 0.09], 0.5);
const TEAL = paint([0.01, 0.2, 0.23], 0.45);
const CORAL = paint([0.7, 0.13, 0.06], 0.45);
const SUN = paint([0.78, 0.46, 0.03], 0.45);
const ROOF = sheet([0.36, 0.075, 0.05]);
const PICKET = paint([0.76, 0.76, 0.73], 0.6);

/** Seen from both sides. */
function both(shape: Shape, points: readonly V3[]): void {
  shape.facing(points, [0, 0, 1]);
  shape.facing(points, [0, 0, -1]);
}
/** Of a hull: its outline at the deck, bow at +x, by half its length and half its width. */
const hull = (a: number, b: number): P2[] => [
  [-a, -b * 0.75],
  [-a * 0.2, -b],
  [a * 0.55, -b * 0.62],
  [a, 0],
  [a * 0.55, b * 0.62],
  [-a * 0.2, b],
  [-a, b * 0.75],
];
/** Someone who sits, `y` at the seat, looking along x. */
function sitter(kit: Kit, [x, y, z]: V3, shirt: ReturnType<typeof paint>, lean = 0): void {
  kit.of(shirt).bar([x, y, z], [x + lean, y + 0.55, z], 0.3, 0.42, true);
  kit.of(SKIN).box([x + lean * 1.2, y + 0.72, z], [0.19, 0.24, 0.17]);
}

/** Four and a half metres long, two people hiking out to windward; the sail a little to leeward. */
const dinghy =
  (sail: ReturnType<typeof paint>, spinnaker: ReturnType<typeof paint> | null) =>
  (kit: Kit, level: Level): void => {
    const y = DEEP;
    const white = kit.of(WHITE);
    white.walls(hull(2.1, 0.75), { from: y - 0.35, to: y + 0.42, into: hull(2.35, 0.95) });
    kit.of(sail).walls(hull(2.37, 0.97), { from: y + 0.3, to: y + 0.38, top: false });
    // Heeled: the mast leans to leeward, +z.
    const mast = (h: number, x = 0.7): V3 => [x - h * 0.03, y + 0.4 + h, h * 0.14];
    kit.of(STEEL).bar(mast(0), mast(6.6), 0.07);
    kit.of(STEEL).bar(mast(0.75), [-2.2, y + 1.15, 0.75], 0.06);
    const boom: V3 = [-2.15, y + 1.2, 0.75];
    const belly = (t: number): V3 => {
      const m = mast(0.8 + 5.7 * t);
      const w = (1 - t) ** 0.8;
      return [
        m[0] + (boom[0] - 0.6) * w,
        m[1] + 0.1,
        m[2] + 0.6 * w + 0.22 * Math.sin(Math.PI * t),
      ];
    };
    const cloth = kit.of(CLOTH);
    const n = level === 0 && !kit.lean ? 6 : 2;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const strip = i === n - 1 && n > 2 ? kit.of(sail) : cloth;
      both(strip, [mast(0.8 + 5.7 * a), belly(a), belly(b), mast(0.8 + 5.7 * b)]);
    }
    both(cloth, [[2.3, y + 0.5, 0], [0.55, y + 0.9, 0.5], mast(4.9)]);
    if (spinnaker) {
      const [p, q, r]: V3[] = [[3.5, y + 1.6, -1], [2.5, y + 1.3, 1.9], mast(6)];
      const out: V3 = [3.6, y + 3.6, 0.8];
      const shape = kit.of(spinnaker);
      for (const [a, b] of [
        [p, q],
        [q, r],
        [r, p],
      ] as [V3, V3][])
        both(shape, [a, b, out]);
    }
    if (level === 0) {
      sitter(kit, [-0.4, y + 0.42, -0.95], NAVY);
      sitter(kit, [-1.2, y + 0.42, -0.95], CORAL);
    }
  };

/** Eighteen metres, eight who row and one who steers. */
function eight(kit: Kit, level: Level): void {
  const y = DEEP;
  kit.of(SUN).walls(hull(8.6, 0.16), { from: y - 0.12, to: y + 0.2, into: hull(9, 0.32) });
  const oar = kit.of(CLOTH);
  const blade = kit.of(NAVY);
  for (let i = 0; i < 8; i++) {
    const x = -4.6 + i * 1.32;
    const side = i % 2 ? 1 : -1;
    if (level === 0) sitter(kit, [x, y + 0.22, 0], NAVY, 0.22);
    const tip: V3 = [x - 0.9, y + 0.12, side * 2.9];
    oar.bar([x + 0.1, y + 0.5, side * -0.1], tip, 0.06);
    blade.bar(tip, [x - 1.1, y + 0.06, side * 3.4], 0.24, 0.04);
  }
  if (level === 0) sitter(kit, [-6.1, y + 0.2, 0], SUN);
}

/** Seven of them around the origin, two with grey young. */
function swans(kit: Kit, level: Level): void {
  const y = DEEP;
  const roll = dice(83);
  const n = level === 0 && !kit.lean ? 8 : 5;
  const black = kit.of(BLACK);
  for (let i = 0; i < 7; i++) {
    const [x, z] = [(i % 4) * 3.4 - 5 + roll() * 2, Math.floor(i / 4) * 4.2 - 2 + roll() * 2.4];
    const yaw = roll() * 1.6 - 0.8;
    black.place([x, y, z], yaw);
    // The body: a boat of feathers, raised at the tail.
    const ring = (t: number): V3[] => {
      const w = 0.3 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)) ** 0.7;
      const h = 0.36 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.72)) ** 0.8;
      return circle(0, 0, 1, n).map(([a, b]): V3 => [
        -0.62 + t * 1.15,
        0.08 + Math.max(-0.12, b * h) + 0.16 * (1 - t) ** 3,
        a * w,
      ]);
    };
    const rows = [0, 0.25, 0.55, 0.85, 1].map(ring).map((r) => [...r, r[0]!]);
    black.grid(rows.toReversed());
    const dips = i === 5;
    const neck: V3[] = dips
      ? [
          [0.42, 0.22, 0],
          [0.72, 0.46, 0],
          [0.95, 0.3, 0],
          [1, -0.1, 0],
        ]
      : [
          [0.42, 0.2, 0],
          [0.62, 0.5, 0],
          [0.5, 0.8, 0],
          [0.56, 1, 0],
          [0.72, 1.02, 0],
        ];
    black.bars(neck, 0.09);
    if (!dips) {
      black.box([0.74, 1.02, 0], [0.17, 0.12, 0.1]);
      const beak = kit.of(BEAK).place([x, y, z], yaw);
      beak.bar([0.8, 1.01, 0], [0.98, 0.96, 0], 0.06, 0.05, true);
      beak.place();
    }
    black.place();
  }
  if (level === 0)
    for (let i = 0; i < 4; i++)
      kit.of(GREY).box([-1.4 + i * 0.7, y + 0.1, 5.4 + (i % 2) * 0.4], [0.34, 0.2, 0.2]);
}

/** Half its length and depth, metres; its veranda looks along -z, over the water or the green. */
export const CLUB = { long: 26, deep: 11, veranda: 3.4, eaves: 6.6 } as const;
function clubhouse(kit: Kit, level: Level): void {
  const { long, deep, veranda, eaves } = CLUB;
  const [a, z0, z1] = [long / 2, veranda, veranda + deep];
  const wall = kit.of(paint([0.68, 0.62, 0.5], 0.85));
  const trim = kit.of(WHITE);
  wall.walls(rect(0, (z0 + z1) / 2, long, deep), { from: -1.5, to: eaves, top: false });
  // A hipped roof with a lantern on its ridge, and a lower one all along the veranda.
  const roof = kit.of(ROOF);
  const e = 0.7;
  const mid = (z0 + z1) / 2;
  const [ridge, top] = [a - deep / 2, eaves + 3.4];
  const [w, n, s, x] = [-a - e, z0 - e, z1 + e, a + e];
  roof.facing(
    [
      [w, eaves, n],
      [x, eaves, n],
      [ridge, top, mid],
      [-ridge, top, mid],
    ],
    [0, 1, -1],
  );
  roof.facing(
    [
      [w, eaves, s],
      [x, eaves, s],
      [ridge, top, mid],
      [-ridge, top, mid],
    ],
    [0, 1, 1],
  );
  roof.facing(
    [
      [w, eaves, n],
      [w, eaves, s],
      [-ridge, top, mid],
    ],
    [-1, 1, 0],
  );
  roof.facing(
    [
      [x, eaves, n],
      [x, eaves, s],
      [ridge, top, mid],
    ],
    [1, 1, 0],
  );
  kit.of(TIMBER).flat(rect(0, mid, long + 2 * e, deep + 2 * e), eaves - 0.02, false);
  trim.box([0, top + 0.5, mid], [3, 2.2, 3]);
  roof.walls(rect(0, mid, 3.8, 3.8), {
    from: top + 1.6,
    to: top + 3.4,
    into: rect(0, mid, 0.2, 0.2),
  });
  trim.bar([0, top + 3.2, mid], [0, top + 7.4, mid], 0.09);
  both(kit.of(TEAL), [
    [0, top + 7.2, mid],
    [1.7, top + 7, mid],
    [1.7, top + 6.1, mid],
    [0, top + 6.2, mid],
  ]);
  // Two floors of veranda.
  const floor = kit.of(DECKING);
  floor.box([0, 0.2, veranda / 2], [long, 0.5, veranda]);
  floor.box([0, 3.35, veranda / 2], [long, 0.22, veranda]);
  roof.facing(
    [
      [-a - 0.3, 5.9, -0.4],
      [a + 0.3, 5.9, -0.4],
      [a + 0.3, eaves + 0.25, z0],
      [-a - 0.3, eaves + 0.25, z0],
    ],
    [0, 1, -0.4],
  );
  kit.of(TIMBER).facing(
    [
      [-a - 0.3, 5.85, -0.4],
      [a + 0.3, 5.85, -0.4],
      [a + 0.3, eaves + 0.2, z0],
      [-a - 0.3, eaves + 0.2, z0],
    ],
    [0, -1, 0],
  );
  const bays = 8;
  for (let i = 0; i <= bays; i++) {
    const px = -a + (i * long) / bays;
    trim.bar([px, 0, 0.1], [px, 5.95, 0.1], 0.16);
    if (level === 0 && i < bays)
      for (const y of [2.7, 5.5]) {
        // Brackets under the beam.
        const next = px + long / bays;
        trim.bar([px, y, 0.1], [px + 0.7, y + 0.42, 0.1], 0.07);
        trim.bar([next, y, 0.1], [next - 0.7, y + 0.42, 0.1], 0.07);
      }
  }
  for (const y of [3.05, 5.85]) trim.bar([-a, y, 0.1], [a, y, 0.1], 0.12, 0.24);
  for (const y of [3.8, 4.35]) trim.bar([-a, y, 0.1], [a, y, 0.1], 0.07);
  if (level === 0 && !kit.lean)
    for (let v = -a; v < a; v += 0.42) trim.bar([v, 3.45, 0.1], [v, 4.35, 0.1], 0.045);
  // Glass doors on both floors, and windows to the other sides.
  const pane = kit.of(PANE);
  for (let i = 0; i < bays; i++)
    for (const y of [0.45, 3.5]) {
      const px = -a + ((i + 0.5) * long) / bays;
      pane.box([px, y + 1.15, z0 - 0.02], [2.2, 2.3, 0.08], false);
      if (level === 0) trim.box([px, y + 1.15, z0 - 0.05], [0.09, 2.3, 0.08], false);
      pane.box([px, y + 1.5, z1 + 0.02], [1.5, 1.4, 0.08], false);
    }
  for (const side of [-1, 1])
    for (const y of [1.9, 5]) pane.box([side * (a + 0.02), y, mid], [0.08, 1.4, 5], false);
  if (level === 0) {
    const roll = dice(5);
    const shirts = [NAVY, CORAL, SUN, TEAL, CLOTH];
    for (let i = 0; i < 26; i++)
      sitter(
        kit,
        [-a + 1 + roll() * (long - 2), i % 2 ? 3.9 : 0.9, 0.7 + roll() * 1.6],
        shirts[i % 5]!,
      );
  }
}

/** A jetty of planks out over the water, along -z from the shore, with boats for hire on both sides. */
export const JETTY = 34;
function jetty(kit: Kit, level: Level): void {
  const deck = kit.of(DECKING);
  const pile = kit.of(TIMBER);
  const y = 0.55;
  deck.box([0, y, -JETTY / 2 + 2], [2.6, 0.18, JETTY]);
  deck.box([0, y, -JETTY + 2], [15, 0.18, 2.6]);
  for (let z = 0; z > -JETTY + 3; z -= 4)
    for (const x of [-1.35, 1.35]) pile.bar([x, -2.4, z], [x, y + 0.75, z], 0.24, 0.24, true);
  for (const x of [-7, -3.6, 3.6, 7])
    pile.bar([x, -2.4, -JETTY + 0.8], [x, y + 0.8, -JETTY + 0.8], 0.24, 0.24, true);
  const colours = [CORAL, TEAL, SUN, WHITE];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const at: V3 = [side * 3.1, -0.05, -3.4 - Math.floor(i / 2) * 5];
    const boat = kit.of(colours[(i * 3) % 4]!).place(at, side > 0 ? 0.12 : Math.PI - 0.12);
    boat.walls(hull(1.5, 0.5), { from: -0.2, to: 0.34, into: hull(1.75, 0.72) });
    boat.place();
    if (level === 0) {
      const seat = kit.of(DECKING).place(at, side > 0 ? 0.12 : Math.PI - 0.12);
      for (const x of [-0.8, 0.2]) seat.box([x, 0.37, 0], [0.3, 0.05, 1.15]);
      seat.place();
    }
  }
}

/** Half axes of a cricket ground, metres; its pitch lies along z. The origin is its middle. */
export const OVAL = { a: 56, b: 50 } as const;
function oval(kit: Kit, level: Level): void {
  const { a, b } = OVAL;
  const at = (t: number, grow = 0): P2 => [
    Math.cos(t * TURN) * (a + grow),
    Math.sin(t * TURN) * (b + grow),
  ];
  const fence = kit.of(PICKET);
  const n = level === 0 && !kit.lean ? 132 : 44;
  const ring = Array.from({ length: n + 1 }, (_, i) => at(i / n));
  if (level === 0) {
    for (const y of [0.3, 0.82])
      fence.bars(
        ring.map(([x, z]): V3 => [x, y, z]),
        0.05,
        0.08,
      );
    const pickets = kit.lean ? 420 : 1250;
    for (let i = 0; i < pickets; i++) {
      const [[x, z], [p, q]] = [at(i / pickets), at((i + 0.55) / pickets)];
      const out: V3 = [x, 0, z * 1.2];
      const face: V3[] = [
        [x, -0.1, z],
        [p, -0.1, q],
        [p, 1, q],
        [x, 1, z],
      ];
      fence.facing(face, out);
      fence.facing(face, [-out[0], 0, -out[2]]);
    }
  } else {
    const pale = kit.of(paint([0.5, 0.52, 0.44], 0.8));
    for (let i = 0; i < n; i++) {
      const [[x, z], [p, q]] = [ring[i]!, ring[i + 1]!];
      const out: V3 = [x, 0, z];
      const face: V3[] = [
        [x, -0.1, z],
        [p, -0.1, q],
        [p, 0.95, q],
        [x, 0.95, z],
      ];
      pale.facing(face, out);
      pale.facing(face, [-out[0], 0, -out[2]]);
    }
  }
  // The strip that they roll, two wickets, sight screens at both ends, a scoreboard.
  kit.of(paint([0.42, 0.36, 0.2], 0.95)).flat(rect(0, 0, 3.05, 22), 0.07);
  for (const s of [-1, 1]) {
    for (const x of [-0.1, 0, 0.1]) kit.of(SUN).bar([x, 0, s * 10], [x, 0.75, s * 10], 0.05);
    const z = s * (b + 2.4);
    kit.of(WHITE).box([0, 2.6, z], [11, 4.4, 0.16]);
    for (const x of [-4.4, 4.4]) kit.of(GREY).bar([x, -0.3, z + s * 1.4], [x, 3.6, z], 0.12);
  }
  const [sx, sz] = at(0.09, 5);
  kit.of(paint([0.02, 0.07, 0.035], 0.6)).box([sx, 3.4, sz], [7.4, 4, 0.5]);
  for (const x of [-3, 3]) kit.of(WHITE).bar([sx + x, -0.3, sz], [sx + x, 1.6, sz], 0.2);
  for (let i = 0; i < 12; i++)
    kit
      .of(CLOTH)
      .box(
        [sx - 2.7 + (i % 6) * 1.08, 4.3 - Math.floor(i / 6) * 1.6, sz - 0.27],
        [0.62, 0.95, 0.05],
      );
  if (level !== 0) return;
  // Eleven in the field, two at the bat, two umpires.
  const men: P2[] = [
    [0.7, 9],
    [-0.8, -9.6],
    [0, 13.2],
    [2.4, 13],
    [4.2, 12.4],
    [-15, 8],
    [18, 2],
    [-20, -12],
    [14, -17],
    [34, 12],
    [-36, 4],
    [6, -40],
    [-14, 36],
    [-1.6, -11.4],
    [-13, 10.2],
  ];
  men.forEach(([x, z], i) => {
    const cloth = i > 12 ? kit.of(NAVY) : kit.of(CLOTH);
    for (const s of [-0.13, 0.13])
      kit.of(i > 12 ? DARK : CLOTH).bar([x + s * 1.5, 0, z], [x + s, 0.88, z], 0.16);
    cloth.bar([x, 0.85, z], [x, 1.46, z], 0.4, 0.24, true);
    for (const s of [-1, 1])
      cloth.bar([x + s * 0.22, 1.42, z], [x + s * 0.42, 0.95, z + 0.12], 0.11);
    kit.of(SKIN).box([x, 1.62, z], [0.18, 0.24, 0.19]);
    kit.of(CLOTH).lathe(
      [x, 1.7, z],
      [
        [0, 0.24],
        [0.03, 0.24],
        [0.06, 0.11],
        [0.14, 0.09],
        [0.14, 0],
      ],
      7,
    );
  });
}

/** Five white marquees with pointed roofs in a row, open to the road, 10 m each. */
function marquees(kit: Kit, level: Level): void {
  const w = 10;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * (w + 0.6);
    const cloth = kit.of(CLOTH);
    // The roof hangs through between the mast and the eaves.
    const rows = level === 0 ? [0, 0.3, 0.6, 1] : [0, 1];
    const ring = (t: number): V3[] => {
      const r = (w / 2) * (1 - t);
      const y = 3.1 + 4.2 * t ** 1.9;
      return [
        [x - r, y, w / 2 - r],
        [x + r, y, w / 2 - r],
        [x + r, y, w / 2 + r],
        [x - r, y, w / 2 + r],
      ];
    };
    for (let k = 1; k < rows.length; k++) {
      const [low, high] = [ring(rows[k - 1]!), ring(rows[k]!)];
      for (let c = 0; c < 4; c++) {
        const d = (c + 1) % 4;
        const out: V3 = [low[c]![0] + low[d]![0] - 2 * x, 3, low[c]![2] + low[d]![2] - w];
        cloth.facing([low[c]!, low[d]!, high[d]!, high[c]!], out);
        if (level === 0)
          cloth.facing([low[c]!, low[d]!, high[d]!, high[c]!], [-out[0], -3, -out[2]]);
      }
    }
    const [q, z] = [w / 2 - 0.05, w / 2];
    for (const [px, pz] of [
      [-q, 0.05],
      [q, 0.05],
      [-q, w - 0.05],
      [q, w - 0.05],
    ] as const)
      kit.of(STEEL).bar([x + px, -0.4, pz], [x + px, 3.15, pz], 0.12);
    // A valance, walls behind and at the sides, a floor, a bar and people at it.
    for (const pz of [0, w]) cloth.box([x, 2.95, pz], [w, 0.4, 0.04]);
    cloth.box([x, 1.4, w - 0.02], [w, 3, 0.04]);
    if (i === 0 || i === 4) cloth.box([x + (i ? q : -q), 1.4, z], [0.04, 3, w]);
    kit.of(DECKING).box([x, 0.1, z], [w, 0.24, w]);
    const flag = [TEAL, CORAL, SUN][i % 3]!;
    kit.of(STEEL).bar([x, 7.2, z], [x, 9.4, z], 0.06);
    both(kit.of(flag), [
      [x, 9.35, z],
      [x + 1.5, 9, z + 0.2],
      [x, 8.6, z],
    ]);
    if (level !== 0) continue;
    kit.of(WHITE).box([x, 0.75, w - 2.4], [6, 1.1, 0.8]);
    kit.of(flag).box([x, 0.75, w - 2.82], [6, 0.35, 0.04], false);
    const roll = dice(i + 11);
    for (let k = 0; k < 6; k++) {
      const [px, pz] = [x - 3.6 + roll() * 7.2, 1.2 + roll() * 5];
      kit.of(WHITE).lathe(
        [px, 0.2, pz],
        [
          [0, 0.05],
          [1, 0.05],
          [1.05, 0.36],
          [1.08, 0],
        ],
        7,
      );
      const shirt = [NAVY, CORAL, CLOTH, TEAL, SUN, DARK][k]!;
      for (const s of [-1, 1]) {
        const [sx, sz] = [px + s * 0.55, pz + (roll() - 0.5) * 0.5];
        kit.of(DARK).bar([sx, 0.2, sz], [sx, 1.05, sz], 0.26, 0.18);
        kit.of(shirt).bar([sx, 1.03, sz], [sx, 1.62, sz], 0.4, 0.24, true);
        kit.of(SKIN).box([sx, 1.78, sz], [0.18, 0.24, 0.18]);
      }
    }
  }
}

/** Four trucks that sell food, awnings open to the front, parasols and benches before them. */
function trucks(kit: Kit, level: Level): void {
  const colours = [TEAL, CORAL, SUN, WHITE];
  colours.forEach((colour, i) => {
    const x = (i - 1.5) * 8.6;
    const body = kit.of(colour);
    body.box([x, 1.75, 5], [5.6, 2.5, 2.3]);
    kit.of(WHITE).box([x, 3.06, 5], [5.7, 0.14, 2.4]);
    kit.of(PANE).box([x + 2.55, 2.15, 5], [0.6, 0.9, 1.9], false);
    kit.of(DARK).box([x - 0.5, 2, 3.84], [3.4, 1.15, 0.05], false);
    const awning = kit.of(i % 2 ? CLOTH : CORAL);
    const cloth: V3[] = [
      [x - 2.4, 2.72, 3.85],
      [x + 1.4, 2.72, 3.85],
      [x + 1.4, 2.35, 2.2],
      [x - 2.4, 2.35, 2.2],
    ];
    awning.facing(cloth, [0, 1, 0]);
    awning.facing(cloth, [0, -1, 0]);
    for (const dx of [-1.8, 1.8])
      for (const z of [3.95, 6.05]) kit.of(DARK).box([x + dx, 0.36, z], [0.72, 0.72, 0.24]);
    // A parasol over a table with two benches.
    for (const [px, pz] of [
      [x - 2.2, -1.2],
      [x + 2, -2.4],
    ] as const) {
      const n = 8;
      for (let k = 0; k < n; k++) {
        const [p, q] = [(k / n) * TURN, ((k + 1) / n) * TURN];
        const shape = kit.of(k % 2 ? CLOTH : colours[(i + 1) % 3]!);
        const tri: V3[] = [
          [px + Math.cos(p) * 1.7, 2.25, pz + Math.sin(p) * 1.7],
          [px + Math.cos(q) * 1.7, 2.25, pz + Math.sin(q) * 1.7],
          [px, 2.85, pz],
        ];
        const out: V3 = [Math.cos((p + q) / 2), 1.6, Math.sin((p + q) / 2)];
        shape.facing(tri, out);
        if (level === 0) shape.facing(tri, [-out[0], -1.6, -out[2]]);
      }
      kit.of(STEEL).bar([px, 0, pz], [px, 2.8, pz], 0.06);
      kit.of(DECKING).box([px, 0.74, pz], [1.8, 0.07, 0.8]);
      if (level !== 0) continue;
      for (const s of [-1, 1]) {
        kit.of(DECKING).box([px, 0.45, pz + s * 0.75], [1.8, 0.06, 0.3]);
        sitter(
          kit,
          [px - 0.5 * s, 0.48, pz + s * 0.75],
          [NAVY, CLOTH, CORAL, TEAL][(i + (s > 0 ? 1 : 0)) % 4]!,
        );
      }
    }
  });
  if (level === 0) {
    // Strings of lamps from truck to truck.
    const rope = kit.of(line([0.05, 0.05, 0.05]));
    for (let i = 0; i < 3; i++) {
      const [p, q] = [(i - 1.5) * 8.6, (i - 0.5) * 8.6];
      rope.line(
        Array.from({ length: 7 }, (_, k): V3 => [
          p + ((q - p) * k) / 6,
          3.9 - 2.4 * (k / 6) * (1 - k / 6),
          3,
        ]),
        0.012,
      );
    }
    for (let i = 0; i < 4; i++)
      kit.of(GREY).bar([(i - 1.5) * 8.6, 3, 4], [(i - 1.5) * 8.6, 3.95, 3], 0.05);
  }
}

const top = (t: number): number => 1 + 1.5 * Math.sin(Math.PI * t);
/** A foot bridge of timber on low arches between the shore and an islet: 40 m along x. */
function footbridge(kit: Kit): void {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    const [x, u] = [a * 40 - 20, b * 40 - 20];
    kit.of(DECKING).bar([x, top(a), 0], [u, top(b), 0], 2.6, 0.2);
    for (const z of [-1.3, 1.3]) {
      kit.of(WHITE).bar([x, top(a) + 1.05, z], [u, top(b) + 1.05, z], 0.09);
      kit.of(WHITE).bar([x, top(a), z], [x, top(a) + 1.1, z], 0.09);
      kit.of(CAST).bar([x, -2, z], [x, top(a), z], 0.3);
    }
  }
}

export const PORT_PHILLIP: Readonly<Record<string, Model>> = {
  dinghy: levels([260, 2200], dinghy(TEAL, null)),
  "dinghy-red": levels([260, 2200], dinghy(CORAL, CORAL)),
  "rowing-eight": levels([240, 1400], eight),
  "black-swans": distant(levels([90, 380], swans)),
  clubhouse: levels([260, 2500], clubhouse),
  jetty: levels([220, 1500], jetty),
  "cricket-oval": distant(levels([170, 1200], oval)),
  marquees: levels([200, 1800], marquees),
  "food-trucks": levels([160, 1100], trucks),
  footbridge: levels([1500], footbridge),
};
