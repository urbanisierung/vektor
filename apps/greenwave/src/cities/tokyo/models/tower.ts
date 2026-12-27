/**
 * Tokyo Tower, 1958: 333 m of riveted lattice, four legs on a square of 80 m that bend inwards, two decks for looking out, and the
 * aerials on top. Orange and white, under warm floodlights at night. A low house stands between its feet.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { type P2, rect } from "@vektor/shell/shape";

/** Height, and from the axis to the middle of a leg. */
const CURVE: readonly P2[] = [
  [0, 37.5],
  [14, 34],
  [30, 29.8],
  [48, 25.4],
  [66, 21],
  [84, 17.3],
  [102, 14.3],
  [122, 11.6],
  [142, 9.7],
  [160, 8.4],
  [180, 7.1],
  [200, 6],
  [220, 5],
  [236, 4.3],
  [252, 3.7],
];
/** The bands from the foot up: white from and to. */
const WHITE: readonly P2[] = [
  [66, 102],
  [142, 160],
  [200, 220],
  [236, 252],
];
const at = (y: number): number => {
  const i = Math.max(
    1,
    CURVE.findIndex(([h]) => h >= y),
  );
  const [[a, p], [b, q]] = [CURVE[i - 1]!, CURVE[i]!];
  return p + ((q - p) * (y - a)) / (b - a);
};
/** Half the width of a leg, which is a lattice of its own. */
const thick = (y: number): number => 0.9 + 2.5 * Math.max(0, 1 - y / 150);
const line = (y: number): "lineFloodCream" | "lineFloodOrange" =>
  WHITE.some(([a, b]) => y > a && y < b) ? "lineFloodCream" : "lineFloodOrange";
const TURNS: readonly P2[] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

function legs(kit: Kit): void {
  for (let i = 1; i < CURVE.length; i++) {
    const [low, high] = [CURVE[i - 1]![0], CURVE[i]![0]];
    const mid = (low + high) / 2;
    const steel = line(mid);
    const chord = 0.42 - 0.24 * (mid / 252);
    for (const [sx, sz] of TURNS) {
      const corner = (y: number, cx: number, cz: number): V3 => {
        const [r, t] = [at(y), thick(y)];
        return [sx * r + cx * t, y, sz * r + cz * t];
      };
      kit.far(steel).line([corner(low, 0, 0), corner(high, 0, 0)], chord * 2.6);
      TURNS.forEach(([cx, cz], k) => {
        const [dx, dz] = TURNS[(k + 1) % 4]!;
        kit.near(steel).line([corner(low, cx, cz), corner(high, cx, cz)], chord, 0, 4);
        // Lacing on each side of the leg.
        const n = Math.max(1, Math.round((high - low) / (2.4 * thick(mid))));
        for (let p = 0; p < n; p++) {
          const [a, b] = [low + ((high - low) * p) / n, low + ((high - low) * (p + 1)) / n];
          kit.near(steel).line([corner(a, cx, cz), corner(b, dx, dz)], chord * 0.42, 3);
          kit.near(steel).line([corner(a, dx, dz), corner(b, cx, cz)], chord * 0.42, 3);
          kit.near(steel).line([corner(b, cx, cz), corner(b, dx, dz)], chord * 0.42, 3);
        }
      });
    }
    // Rings and crosses from leg to leg. Under the first two a high arch.
    TURNS.forEach(([sx, sz], k) => {
      const [tx, tz] = TURNS[(k + 1) % 4]!;
      const on = (y: number, t: number): V3 => {
        const r = at(y);
        return [r * (sx + (tx - sx) * t), y, r * (sz + (tz - sz) * t)];
      };
      const bar = chord * 0.75;
      if (low >= 30) {
        for (const drop of [0, 2.2 - mid / 180])
          kit.near(steel).line([on(high - drop, 0), on(high - drop, 1)], bar * 0.8);
        const steps = Math.max(2, Math.round((2 * at(high)) / 4.5));
        for (let s = 0; s < steps; s++)
          kit
            .near(steel)
            .line(
              [on(high - (s % 2 ? 2 : 0), s / steps), on(high - (s % 2 ? 0 : 2), (s + 1) / steps)],
              bar * 0.4,
              4,
            );
        kit.far(steel).line([on(high, 0), on(high, 1)], bar * 1.6);
        kit.both(steel).line([on(low, 0), on(high, 0.5)], bar);
        kit.both(steel).line([on(low, 1), on(high, 0.5)], bar);
        kit.near(steel).line([on(low, 0.5), on((low + high) / 2, 0.25)], bar * 0.6, 6);
        kit.near(steel).line([on(low, 0.5), on((low + high) / 2, 0.75)], bar * 0.6, 6);
      }
      if (i === 1) {
        // The arch from leg to leg.
        const arch = (inside: number): V3[] =>
          Array.from({ length: 17 }, (_, s) => {
            const t = s / 16;
            const y = 8 + (22 + inside) * Math.sqrt(1 - (2 * t - 1) ** 2);
            return on(y, 0.06 + 0.88 * t);
          });
        const [lower, upper] = [arch(-2.4), arch(0)];
        kit.near(steel).line(lower, 0.3, 0, 4);
        kit.both(steel).line(upper, 0.36, 0, 4);
        lower.forEach((p, s) => {
          if (s < 16) kit.near(steel).line([p, upper[s + 1]!], 0.16);
          kit.near(steel).line([p, upper[s]!], 0.16);
        });
        for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          const y = 8 + 22 * Math.sqrt(1 - (2 * t - 1) ** 2);
          kit.near(steel).line([on(y, 0.06 + 0.88 * t), on(48, 0.06 + 0.88 * t)], 0.2, 5);
        }
      }
    });
  }
}

/** A deck to look out from: lit glass between two floors, eight corners. */
function lookout(kit: Kit, y: number, half: number, floors: number, high: number): void {
  const c = half * 0.32;
  const ring = (r: number): P2[] => [
    [r, r - c],
    [r - c, r],
    [c - r, r],
    [-r, r - c],
    [-r, c - r],
    [c - r, -r],
    [r - c, -r],
    [r, c - r],
  ];
  kit
    .both("floodSteelWhite")
    .walls(ring(half - 1.4), { from: y - 2, to: y, into: ring(half), bottom: true, top: false });
  for (let f = 0; f < floors; f++) {
    const low = y + f * high;
    kit
      .both("floodSteelWhite")
      .walls(ring(half + 0.15), { from: low, to: low + 1.1, bottom: true });
    kit
      .both("lampWindow")
      .walls(ring(half - 0.1), { from: low + 1.1, to: low + high - 0.7, top: false });
    for (const [px, pz] of ring(half))
      kit.near("floodSteelWhite").box([px * 0.99, low + high / 2, pz * 0.99], [0.4, high, 0.4]);
  }
  const top = y + floors * high;
  kit
    .both("floodSteelWhite")
    .walls(ring(half + 0.3), { from: top - 0.7, to: top + 0.4, bottom: true });
  kit
    .both("floodSteelWhite")
    .walls(ring(half - 0.6), { from: top + 0.4, to: top + 2.2, into: ring(half * 0.62) });
}

function mast(kit: Kit): void {
  const parts: readonly (readonly [number, number, number, "floodOrange" | "floodSteelWhite"])[] = [
    [252, 268, 2.1, "floodSteelWhite"],
    [268, 284, 1.9, "floodOrange"],
    [284, 300, 1.6, "floodSteelWhite"],
    [300, 314, 1, "floodOrange"],
    [314, 324, 0.7, "floodSteelWhite"],
    [324, 333, 0.4, "floodOrange"],
  ];
  for (const [low, high, half, stuff] of parts) {
    kit.both(stuff).walls(rect(0, 0, half * 1.2, half * 1.2), { from: low, to: high });
    kit.both(stuff).box([0, low + 0.3, 0], [half * 2.4, 0.6, half * 2.4]);
    if (half < 1) continue;
    const steel = stuff === "floodOrange" ? "lineFloodOrange" : "lineFloodCream";
    for (const [x, z] of TURNS)
      kit.near(steel).line(
        [
          [x * half, low, z * half],
          [x * half, high, z * half],
        ],
        0.12,
      );
    for (let y = low + 2; y < high; y += 2.6)
      kit.near(stuff).box([0, y, 0], [half * 2.1, 0.5, half * 2.1]);
  }
  for (const [y, r] of [
    [333.4, 0.7],
    [284, 0.5],
    [252, 0.5],
  ] as const)
    kit.both("lineLampRed").lamp([0, y, 0], r);
}

export const tower: Model = {
  id: "tokyo-tower",
  marks: [3],
  at: [1532.5, 19, 100],
  bearing: 31.4,
  far: 1500,
  build(kit) {
    legs(kit);
    lookout(kit, 145, 14.4, 2, 5);
    lookout(kit, 248, 6.4, 1, 4.6);
    kit.both("floodSteelWhite").walls(rect(0, 0, 9, 9), { from: 155, to: 160 });
    mast(kit);
    // The lifts in the middle, down to the house.
    kit.near("steelRed").walls(rect(0, 0, 6.4, 6.4), { from: 17, to: 146 });
    kit.near("lineFloodOrange").line(
      [
        [3.4, 17, 3.4],
        [3.4, 145, 3.4],
      ],
      0.14,
    );
    // The feet, and the house.
    for (const [x, z] of TURNS) {
      kit.both("concrete").walls(rect(x * 37.8, z * 37.8, 9.4, 9.4), { from: -8, to: 1.2 });
      kit.near("concrete").walls(rect(x * 37.6, z * 37.6, 7.6, 7.6), { from: 1.2, to: 2.2 });
    }
    kit.both("decoCream").walls(rect(0, 0, 76, 45), { from: -8, to: 16.5 });
    kit.near("warmWindow").walls(rect(0, 0, 76.3, 45.3), { from: 0.5, to: 3.6, top: false });
    kit.near("steelWhite").walls(rect(0, 0, 78.5, 47.5), { from: 4, to: 4.7, bottom: true });
    kit.near("steelWhite").walls(rect(0, 0, 76.8, 45.8), { from: 16.5, to: 17.4 });
    kit.near("steelGrey").box([-14, 18.6, 6], [16, 4, 12]);
    // What throws the light, along the first ring.
    for (const [x, z] of TURNS)
      for (const y of [31, 67, 103, 162])
        kit.near("lineLampWarm").lamp([x * (at(y) + thick(y)), y, z * (at(y) + thick(y))], 0.35);
  },
};
