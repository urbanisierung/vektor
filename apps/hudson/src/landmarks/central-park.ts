/**
 * What the map leaves out of Central Park: the white iron Bow Bridge over the Lake, Bethesda Terrace with the angel of its fountain,
 * the stone Gapstow Bridge over the Pond, the Wollman Rink white with ice in December, and the Obelisk.
 */
import type { Kit, Model } from "./kit/model";
import { circle, type P2, rect, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

interface Arch {
  long: number;
  wide: number;
  span: number;
  rise: number;
  /** Height of the deck at its ends and in its middle. */
  ends: number;
  mid: number;
  stuff: StuffName;
  thick: number;
}
const deckAt = (b: Arch, x: number): number => b.mid - (b.mid - b.ends) * ((2 * x) / b.long) ** 2;

/** A bridge of one flat arch along x: its two faces and the way over it. */
function archBridge(kit: Kit, b: Arch): void {
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 14 : 4;
    const span = Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = Math.PI * (1 - i / n);
      return [(Math.cos(a) * b.span) / 2, -0.3 + Math.sin(a) * b.rise];
    });
    const top = Array.from({ length: n + 1 }, (_, i): P2 => {
      const x = b.long / 2 - (b.long * i) / n;
      return [x, deckAt(b, x)];
    });
    const face: P2[] = [[-b.long / 2, -1], ...span, [b.long / 2, -1], ...top];
    for (const s of [-1, 1])
      kit[level](b.stuff).plate(
        face,
        [],
        [0, 0, (s * (b.wide - b.thick)) / 2],
        [1, 0, 0],
        [0, 1, 0],
        b.thick,
      );
    const half = b.wide / 2 - b.thick;
    kit[level](b.stuff === "steelWhite" ? "planks" : "concrete").grid(
      [-half, half].map((z) => top.map(([x, y]): V3 => [x, y - 0.25, z])),
    );
    // The underside of the arch.
    kit[level](b.stuff).grid([-half, half].map((z) => span.map(([x, y]): V3 => [x, y + 0.02, z])));
  }
}

/** A railing of iron along a bridge: posts, a rail and rings between them. */
function railing(kit: Kit, b: Arch, z: number): void {
  const n = Math.round(b.long / 1.3);
  const xs = Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * b.long);
  kit.near("lineWhite").line(
    xs.map((x): V3 => [x, deckAt(b, x) + 1.15, z]),
    0.14,
  );
  xs.forEach((x, i) => {
    const y = deckAt(b, x);
    kit.near("lineWhite").line(
      [
        [x, y, z],
        [x, y + 1.15, z],
      ],
      0.07,
      1.3,
    );
    if (i === n) return;
    const c = x + b.long / n / 2;
    kit.near("lineWhite").line(
      circle(0, 0, 0.5, 8)
        .map(([u, v]): V3 => [c + u, deckAt(b, c) + 0.55 + v, z])
        .concat([[c + 0.5, deckAt(b, c) + 0.55, z]]),
      0.05,
      1.3,
    );
  });
  kit.far("steelWhite").bar([-b.long / 2, b.ends + 0.6, z], [0, b.mid + 0.6, z], 0.2, 1);
  kit.far("steelWhite").bar([0, b.mid + 0.6, z], [b.long / 2, b.ends + 0.6, z], 0.2, 1);
}

const BOW: Arch = {
  long: 44,
  wide: 5,
  span: 27,
  rise: 2.6,
  ends: 1.3,
  mid: 3.3,
  stuff: "steelWhite",
  thick: 0.4,
};
const GAPSTOW: Arch = {
  long: 26,
  wide: 7,
  span: 13,
  rise: 3.6,
  ends: 2,
  mid: 4.6,
  stuff: "graniteGrey",
  thick: 0.9,
};

const bowBridge: Model = {
  id: "bow-bridge",
  at: [-150, 17.1, -5082],
  bearing: 58.8,
  build(kit) {
    archBridge(kit, BOW);
    for (const z of [-2.35, 2.35]) railing(kit, BOW, z);
    // Urns over the ends of the arch.
    for (const x of [-18, -13.8, 13.8, 18])
      for (const z of [-2.5, 2.5])
        kit.near("steelWhite").lathe(
          [x, deckAt(BOW, x), z],
          [
            [0, 0.3],
            [1.1, 0.2],
            [1.4, 0.45],
            [1.7, 0.5],
            [2, 0.05],
          ],
          8,
        );
  },
};

const gapstowBridge: Model = {
  id: "gapstow-bridge",
  at: [-323, 7.6, -4101],
  bearing: 333.4,
  build(kit) {
    archBridge(kit, GAPSTOW);
    const xs = Array.from({ length: 13 }, (_, i) => (i / 12 - 0.5) * GAPSTOW.long);
    for (const z of [-3.05, 3.05]) {
      for (const level of ["near", "far"] as const)
        kit[level]("graniteGrey").bars(
          (level === "near" ? xs : [-13, 0, 13]).map((x): V3 => [x, deckAt(GAPSTOW, x) + 0.5, z]),
          0.8,
          1,
        );
      // The stones of the arch.
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI;
        const at = (r: number): V3 => [
          Math.cos(a) * (6.5 + r),
          -0.3 + Math.sin(a) * (3.6 + r),
          z * 1.17,
        ];
        kit.near("granite").bar(at(0.05), at(0.75), 0.25, 0.55, true);
      }
    }
  },
};

/** Flight of steps down from the terrace towards -z. */
function stair(kit: Kit, x: number): void {
  for (let i = 0; i < 12; i++)
    kit.near("limestone").walls(rect(x, 41.5 - i * 0.85, 8, 0.85), {
      from: -1,
      to: 5.5 - (i + 1) * 0.3,
    });
  kit.far("limestone").walls(rect(x, 36.8, 8, 10), { from: -1, to: 3.5 });
  for (const s of [-1, 1]) {
    kit
      .near("floodStoneDim")
      .bar([x + s * 4.2, 6.2, 41.8], [x + s * 4.2, 2.6, 31.5], 0.5, 0.9, true);
    kit.near("floodStoneDim").box([x + s * 4.2, 1.8, 31], [1, 3.6, 1]);
  }
}

function fountain(kit: Kit): void {
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 32 : 10;
    kit[level]("limestone").lathe(
      [0, 0, 0],
      [
        [-1, 14.4],
        [0.7, 14.2],
        [0.75, 13.3],
        [0.2, 13.3],
      ],
      n,
    );
    kit[level]("water").flat(circle(0, 0, 13.35, n), 0.45);
    kit[level]("limestone").lathe(
      [0, 0, 0],
      [
        [0, 2.6],
        [1.2, 2.2],
        [1.6, 0.9],
        [3.2, 0.8],
        [3.7, 3.4],
        [4, 3.5],
        [4.05, 0.7],
        [5.2, 0.5],
      ],
      level === "near" ? 16 : 6,
    );
    // The angel: a long gown, her wings spread.
    const bronze = kit[level]("bronzeDark");
    bronze.lathe(
      [0, 0, 0],
      [
        [5.2, 0.75],
        [6.2, 0.4],
        [7.2, 0.3],
        [7.4, 0.08],
        [7.6, 0.28],
        [7.95, 0.02],
      ],
      8,
    );
    for (const s of [-1, 1])
      bronze.plate(
        [
          [s * 0.2, 6.4],
          [s * 0.9, 6.7],
          [s * 2.1, 8.1],
          [s * 1.6, 7.9],
          [s * 0.9, 7.6],
          [s * 0.2, 7.1],
        ],
        [],
        [0, 0, 0.35],
        [1, 0, 0],
        [0, 1, 0],
        0.14,
      );
  }
  kit.near("bronzeDark").bar([0.25, 6.9, 0], [0.9, 6.5, -1], 0.16);
  kit.near("floodFall").lathe(
    [0, 0, 0],
    [
      [0.5, 3.8],
      [3.7, 3.45],
    ],
    20,
  );
}

const bethesda: Model = {
  id: "bethesda-terrace",
  at: [-70, 16.6, -4921],
  bearing: 29,
  build(kit) {
    fountain(kit);
    // The wall under the drive with its three arches.
    const face: P2[] = [
      [-13, -1],
      [13, -1],
      [13, 5.5],
      [-13, 5.5],
    ];
    const holes = [-7.5, 0, 7.5].map((x): P2[] => [
      [x + 2.4, 0.4],
      [x + 2.4, 2.8],
      [x + 1.7, 4.2],
      [x, 4.8],
      [x - 1.7, 4.2],
      [x - 2.4, 2.8],
      [x - 2.4, 0.4],
    ]);
    kit.near("limestone").plate(face, holes, [0, 0, 42.4], [1, 0, 0], [0, 1, 0], 1.2);
    kit.far("limestone").plate(face, [], [0, 0, 42.4], [1, 0, 0], [0, 1, 0], 1.2);
    kit.near("black").box([0, 2.5, 44.2], [24, 5.6, 0.2]);
    kit.both("concrete").walls(rect(0, 46.5, 44, 6.8), { from: -1, to: 5.3 });
    for (const x of [-17.5, 17.5]) {
      kit.both("limestone").walls(rect(x, 42.4, 9, 1.4), { from: -1, to: 5.45 });
      stair(kit, x * 1.3);
    }
    // Balustrade with its posts, and two tall poles.
    kit.both("floodStoneDim").box([0, 6.4, 42.4], [44, 0.35, 0.6]);
    for (let x = -21.5; x <= 21.5; x += 1)
      kit.near("floodStoneDim").box([x, 5.85, 42.4], [0.3, 0.8, 0.3]);
    for (const x of [-12, -4, 4, 12])
      kit.near("floodStoneDim").box([x * 1.08, 6.4, 42.4], [0.8, 1.9, 0.9]);
    for (const x of [-16, 16]) {
      kit.near("lineDark").line(
        [
          [x, 0, 16],
          [x, 12, 16],
        ],
        0.2,
      );
      kit.near("gold").box([x, 12.3, 16], [0.4, 0.6, 0.4]);
    }
  },
};

/** The edge of the ice, round its corners. */
const ice = (n: number): P2[] =>
  circle(0, 0, 1, n).map(([x, z]): P2 => [
    Math.sign(x) * Math.abs(x) ** 0.6 * 30,
    Math.sign(z) * Math.abs(z) ** 0.6 * 18,
  ]);

const wollmanRink: Model = {
  id: "wollman-rink",
  at: [-386, 12.5, -4211],
  bearing: 29,
  build(kit) {
    kit.near("white").flat(ice(32), 0.5);
    kit.far("white").flat(ice(10), 0.5);
    for (const level of ["near", "far"] as const) {
      const rim = ice(level === "near" ? 32 : 10);
      kit[level]("concrete").walls(rim, { from: -3, to: 0.35 });
      rim.forEach((p, i) => {
        const q = rim[(i + 1) % rim.length]!;
        kit[level]("steelBlue").bar([p[0], 0.3, p[1]], [q[0], 0.3, q[1]], 0.4, 1.4);
      });
    }
    // Skaters.
    for (let i = 0; i < 46; i++) {
      const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 46)];
      const [x, z] = [Math.cos(a) * r * 27, Math.sin(a) * r * 15];
      kit
        .near((["red", "black", "steelBlue", "steelGreen"] as const)[i % 4]!)
        .box([x, 1.3, z], [0.45, 1.6, 0.45]);
    }
    // The house beside the ice, and the lights.
    kit.both("concrete").walls(rect(0, 24, 44, 8), { from: -2, to: 4.2 });
    kit.both("roof").walls(rect(0, 24, 45, 9), { from: 4.2, to: 5, bottom: true });
    for (let x = -18; x <= 18; x += 6) kit.near("warmWindow").box([x, 2, 19.9], [3.6, 2.4, 0.15]);
    for (const x of [-31, -10, 10, 31])
      for (const z of [-20.5, 18.5]) {
        kit.near("lineDark").line(
          [
            [x, 0, z],
            [x, 9, z],
          ],
          0.15,
        );
        kit.both("lineLamp").lamp([x, 9.2, z], 0.35);
      }
  },
};

const obelisk: Model = {
  id: "obelisk",
  at: [388, 30, -5509],
  bearing: 29,
  build(kit) {
    kit.both("graniteGrey").walls(rect(0, 0, 12, 12), { from: -3, to: 0.8 });
    kit.near("graniteGrey").walls(rect(0, 0, 8, 8), { from: 0.8, to: 1.4 });
    kit.both("floodGranite").walls(rect(0, 0, 3.8, 3.8), { from: 1.4, to: 3.8 });
    kit.both("floodGranite").walls(rect(0, 0, 2.4, 2.4), {
      from: 3.8,
      to: 22.6,
      into: rect(0, 0, 1.65, 1.65),
      top: false,
    });
    kit.both("floodGranite").walls(rect(0, 0, 1.65, 1.65), {
      from: 22.6,
      to: 25,
      into: rect(0, 0, 0.04, 0.04),
      top: false,
    });
    for (const x of [-1.5, 1.5])
      for (const z of [-1.5, 1.5]) kit.near("bronze").box([x, 3.9, z], [0.8, 0.2, 0.8]);
    kit.solid([0, 0, 0], [0, 25, 0], 3);
  },
};

export const centralPark: readonly Model[] = [
  bowBridge,
  bethesda,
  gapstowBridge,
  wollmanRink,
  obelisk,
];
