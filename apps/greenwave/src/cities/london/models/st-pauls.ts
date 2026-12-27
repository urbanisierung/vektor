/** St Paul's: the dome over the City, 111 m to the tip of the cross. Local axes from the middle of the dome, the west front at -z. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { classic, column, pane, slab, spot } from "./kit";

const TAU = Math.PI * 2;
/** Lower storey, upper storey, eaves. */
const BODY = { from: -3, to: 30, storeys: [4.5, 19], bay: 6.2, lit: 0.12 } as const;

export const ST_PAULS: Model = {
  id: "st-pauls",
  marks: [6],
  at: [948.5, 16.9, -698.1],
  bearing: 264,
  far: 900,
  build(kit) {
    const s = spot(kit);
    const cross: P2[] = [
      [-18.5, -62],
      [-18.5, -17],
      [-36.5, -17],
      [-36.5, 17],
      [-18.5, 17],
      [-18.5, 62],
      [-11, 72],
      [0, 76],
      [11, 72],
      [18.5, 62],
      [18.5, 17],
      [36.5, 17],
      [36.5, -17],
      [18.5, -17],
      [18.5, -62],
    ];
    const west: P2[] = rect(0, -66.5, 56, 13);
    for (const outline of [cross, west]) {
      classic(kit, outline, BODY);
      s.far("floodStoneMid").walls(outline, { from: -3, to: 31 });
    }
    // Lead over nave, choir and transepts.
    for (const [z0, z1] of [
      [-74, -14],
      [14, 70],
    ] as const)
      gable(kit, 9, z0, z1);
    for (const x of [-1, 1]) {
      const slope = (z: number): void =>
        s.both("steelGrey").facing(
          [
            [x * 14, 31, z],
            [x * 36, 31, z],
            [x * 36, 36, 0],
            [x * 14, 36, 0],
          ],
          [0, 1, z],
        );
      slope(-9);
      slope(9);
      porch(kit, x);
    }
    portico(kit);
    for (const x of [-1, 1]) tower(kit, x * 20.6);
    dome(kit);
  },
};

function gable(kit: Kit, half: number, z0: number, z1: number): void {
  const s = spot(kit);
  for (const x of [-half, half])
    s.both("steelGrey").facing(
      [
        [x, 31, z0],
        [x, 31, z1],
        [0, 36, z1],
        [0, 36, z0],
      ],
      [x, half, 0],
    );
}

/** The half round porch at the end of a transept, a pediment over it. */
function porch(kit: Kit, side: number): void {
  const p = spot(kit, [side * 36.5, 0, 0], (-side * Math.PI) / 2);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + ((i + 0.5) / 6) * Math.PI;
    column(p.near("floodStone"), [Math.cos(a) * 6.2, 2.4, Math.sin(a) * 6.2], 11, 0.6);
  }
  const half = Array.from({ length: 13 }, (_, i): P2 => {
    const a = Math.PI + (i / 12) * Math.PI;
    return [Math.cos(a) * 7.1, Math.sin(a) * 7.1];
  });
  p.both("floodStone").walls(half, { from: 13.4, to: 15.6, bottom: true });
  p.near("graniteGrey").walls(
    half.map(([x, z]): P2 => [x * 1.25, z * 1.25]),
    { from: -3, to: 2.4 },
  );
  pane(p.near("warmWindow"), 0, 2.6, 3.4, 9, 10.7, -0.7);
  pediment(p.both("floodStone"), 9.5, 30.6, 36.5, 0, 1.2);
}
function pediment(
  shape: ReturnType<ReturnType<typeof spot>["near"]>,
  half: number,
  foot: number,
  top: number,
  z: number,
  deep: number,
): void {
  shape.face([
    [half, foot, z - deep],
    [-half, foot, z - deep],
    [0, top, z - deep],
  ]);
  for (const x of [-1, 1])
    shape.facing(
      [
        [x * (half + 0.6), foot, z - deep - 0.5],
        [x * (half + 0.6), foot, z + 6],
        [0, top + 0.5, z + 6],
        [0, top + 0.5, z - deep - 0.5],
      ],
      [x, 1, 0],
    );
}

/** Steps, two rows of coupled columns, the pediment with its saints. */
function portico(kit: Kit): void {
  const s = spot(kit);
  for (let i = 0; i < 8; i++)
    s.near("graniteGrey").box(
      [0, -2.7 + i * 0.35, -80 + i * 0.6],
      [40 - i * 0.8, 0.36, 22 - i * 1.2],
      false,
    );
  s.far("graniteGrey").box([0, -1, -79], [38, 4, 18]);
  s.both("floodStoneDim").box([0, 15.5, -73.4], [27, 33, 0.6]);
  const pairs = [-14.4, -8.9, -3.4, 3.4, 8.9, 14.4];
  for (const [row, foot, high] of [
    [pairs, 0.4, 13.6],
    [pairs.slice(1, 5), 17.4, 11.8],
  ] as const)
    for (const x of row)
      for (const dx of [-0.95, 0.95]) {
        column(s.near("floodStone"), [x + dx, foot, -84], high, 0.68);
        column(s.near("floodStoneMid"), [x + dx, foot, -77], high, 0.68);
      }
  for (const [half, foot, top] of [
    [16.4, 14, 17.4],
    [11.6, 29.2, 31.4],
  ] as const) {
    s.both("floodStone").walls(rect(0, -79.8, half * 2, 11), { from: foot, to: top, bottom: true });
    s.near("floodStone").walls(rect(0, -79.8, half * 2 + 1, 12), {
      from: top - 0.7,
      to: top,
      bottom: true,
    });
  }
  pediment(s.both("floodStone"), 11.8, 31.4, 37.6, -85.2, 0.2);
  // Saints on the gable, larger than life.
  for (const [x, y] of [
    [0, 38],
    [-11.4, 31.6],
    [11.4, 31.6],
  ] as const) {
    s.near("floodStoneMid").lathe(
      [x, y, -85],
      [
        [0, 0.75],
        [1.6, 0.6],
        [2.6, 0.7],
        [3.1, 0.25],
        [3.5, 0.32],
        [3.9, 0],
      ],
      8,
    );
  }
  for (const [x, foot, wide, high] of [
    [0, 0.6, 3.4, 9.4],
    [-9, 0.6, 2.4, 6.4],
    [9, 0.6, 2.4, 6.4],
    [0, 18.6, 3, 7],
    [-6.2, 18.6, 2, 6],
    [6.2, 18.6, 2, 6],
  ] as const)
    pane(s.near("warmWindow"), x, foot, wide, foot + high * 0.8, foot + high, -73.8, 4);
}

/** A west tower: a square storey, then a lantern of columns, a bell of lead, a pineapple of gold. */
function tower(kit: Kit, x: number): void {
  const at: V3 = [x, 0, -77.3];
  const s = spot(kit, at);
  classic(
    kit,
    rect(x, -77.3, 13.9, 13.9),
    { ...BODY, to: 40, storeys: [4.5, 19, 31.5], bay: 13 },
    true,
  );
  s.far("floodStoneMid").walls(rect(0, 0, 13.9, 13.9), { from: -3, to: 41 });
  // Clock on the south tower, a round window on the other.
  const face = spot(kit, at);
  face.near(x > 0 ? "lampWarm" : "glass").facing(
    circle(0, 35, 1.7, 20).map(([u, v]): V3 => [u, v, -7.4]),
    [0, 0, -1],
  );
  s.both("floodStoneMid").walls(circle(0, 0, 4.3, 16), { from: 41, to: 53 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    for (const d of [-0.13, 0.13])
      column(s.near("floodStone"), [Math.cos(a + d) * 5.7, 41.6, Math.sin(a + d) * 5.7], 9, 0.38);
    const w = spot(
      kit,
      [x + Math.cos(a + Math.PI / 8) * 4.32, 0, at[2] + Math.sin(a + Math.PI / 8) * 4.32],
      -a - Math.PI / 8 - Math.PI / 2,
    );
    pane(w.near("lampWarm"), 0, 43, 1.3, 48, 48.7, -0.03);
    s.near("floodStone").lathe(
      [Math.cos(a) * 5.6, 52.6, Math.sin(a) * 5.6],
      [
        [0, 0.5],
        [0.9, 0.55],
        [1.5, 0.2],
        [2, 0],
      ],
      8,
    );
  }
  s.both("floodStone").lathe(
    [0, 0, 0],
    [
      [50.6, 5.9],
      [50.8, 6.5],
      [51.8, 6.6],
      [52.4, 6.6],
      [52.5, 4.6],
    ],
    24,
  );
  s.both("floodStone").lathe(
    [0, 0, 0],
    [
      [52.5, 3.9],
      [57.6, 3.7],
      [57.7, 4.1],
      [58.3, 4.1],
    ],
    16,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    pane(
      spot(kit, [x + Math.cos(a) * 3.85, 0, at[2] + Math.sin(a) * 3.85], -a - Math.PI / 2).near(
        "lampWarm",
      ),
      0,
      53.4,
      0.9,
      56.2,
      56.7,
      -0.05,
    );
  }
  s.both("steelGrey").lathe(
    [0, 0, 0],
    [
      [58.3, 3.7],
      [59.6, 3.5],
      [61.2, 2.6],
      [62.4, 1.4],
      [63.8, 0.8],
      [65.6, 0.6],
    ],
    16,
  );
  s.near("floodGold").lathe(
    [0, 0, 0],
    [
      [65.6, 0.3],
      [66.2, 0.85],
      [67.2, 0.8],
      [68.4, 0],
    ],
    10,
  );
}

/** The outer dome: height and radius. */
const curve = (t: number): P2 => [66 + Math.sin(t) * 19.6, Math.cos(t) * 16.6];

function dome(kit: Kit): void {
  const s = spot(kit);
  const ring = (stuff: Parameters<typeof s.both>[0], profile: readonly P2[], sides = 64): void => {
    s.near(stuff).lathe([0, 0, 0], profile, sides);
    s.far(stuff).lathe([0, 0, 0], profile, 20);
  };
  ring("floodStoneMid", [
    [28, 21.4],
    [40, 21.2],
    [40.1, 21.8],
    [41.2, 21.8],
    [41.3, 17.4],
  ]);
  // Drum behind the colonnade, every fourth bay closed.
  ring("floodStoneDim", [
    [41.3, 17.4],
    [52, 17.4],
  ]);
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * TAU;
    column(s.near("floodStone"), [Math.cos(a) * 20.1, 41.3, Math.sin(a) * 20.1], 9.8, 0.62);
    const b = (i / 32) * TAU;
    const w = spot(kit, [Math.cos(b) * 17.42, 0, Math.sin(b) * 17.42], -b - Math.PI / 2);
    if (i % 4 === 0) {
      w.near("floodStone").box([0, 46.5, -1.4], [2.5, 10.4, 2.9]);
      pane(w.near("floodStoneDim"), 0, 43, 1.4, 48, 48.7, -2.88);
    } else pane(w.near("warmWindow"), 0, 42.6, 1.5, 48.6, 48.6, -0.05);
    if (i % 2 === 0)
      s.far("floodStone").box([Math.cos(a) * 20, 46.4, Math.sin(a) * 20], [1.2, 10, 1.2]);
  }
  ring("floodStone", [
    [51.1, 20],
    [51.2, 21.2],
    [52.6, 21.3],
    [53.2, 21.9],
    [53.6, 21.9],
    [53.7, 20.9],
    [55.2, 20.9],
    [55.3, 21.1],
    [55.6, 21.1],
    [55.7, 20.5],
    [54, 20.4],
    [53.9, 17],
  ]);
  ring("floodStoneMid", [
    [53.9, 17],
    [64.4, 16.8],
    [64.5, 17.8],
    [65.8, 18],
    [65.9, 17],
  ]);
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * TAU;
    const w = spot(kit, [Math.cos(a) * 16.9, 0, Math.sin(a) * 16.9], -a - Math.PI / 2);
    slab(w.near("floodStone"), [-0.45, 0.45], [54, 64.4], 0, 0.35, false);
    const b = (i / 32) * TAU;
    pane(
      spot(kit, [Math.cos(b) * 16.9, 0, Math.sin(b) * 16.9], -b - Math.PI / 2).near("warmWindow"),
      0,
      57.6,
      1.5,
      61.4,
      61.4,
      -0.04,
    );
  }
  // The outer dome of lead, a little higher than a half ball, with its ribs.
  const steps = Array.from({ length: 15 }, (_, i) => curve((i / 14) * 1.36));
  ring("floodMarble", steps);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    s.near("steelPale").bars(
      steps
        .filter((_, k) => k % 2 === 0)
        .map(([y, r]): V3 => [Math.cos(a) * (r + 0.05), y, Math.sin(a) * (r + 0.05)]),
      0.55,
      0.4,
    );
  }
  ring(
    "floodStone",
    [
      [85, 3.6],
      [85.1, 5],
      [86.2, 5.1],
      [86.4, 3.2],
      [94.6, 2.9],
      [94.8, 3.7],
      [95.6, 3.7],
      [95.8, 2.4],
      [98.6, 2.2],
    ],
    20,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    pane(
      spot(kit, [Math.cos(a) * 3.05, 0, Math.sin(a) * 3.05], -a - Math.PI / 2).near("lampWarm"),
      0,
      87.6,
      1.1,
      92.4,
      93,
      -0.15,
    );
    column(
      s.near("floodStone"),
      [Math.cos(a + 0.39) * 3.9, 86.2, Math.sin(a + 0.39) * 3.9],
      8.4,
      0.28,
    );
  }
  ring(
    "steelGrey",
    [
      [98.6, 2.3],
      [100, 2],
      [101.4, 1.2],
      [102.4, 0.6],
    ],
    16,
  );
  s.both("floodGold").lathe(
    [0, 0, 0],
    [
      [102.3, 0.4],
      [102.8, 1],
      [103.6, 1.25],
      [104.4, 1],
      [104.9, 0.3],
    ],
    14,
  );
  s.both("floodGold").box([0, 107.8, 0], [0.45, 6.4, 0.45]).box([0, 108.6, 0], [0.45, 0.45, 3.4]);
}
