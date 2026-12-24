/** A chapel for one very important machine. It is beige. Nobody speaks loudly in here. */
import type { MaterialId, Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { movable, piece } from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, shine } from "../lamps";
import { Quick } from "../mesher";
import { type Design, type Part, solid } from "./design";

const [X0, X1, Z0, Z1, TOP] = [22.6, 29.7, -14, -2.3, 3.7];
const MID = 26.15;
const DEEP = 0.3;
/** Piers along both sides, z from and to; between them the arched coves. */
const PIERS = [
  [-3, -2.3],
  [-4.9, -4.1],
  [-8.4, -7.6],
  [-12.1, -11.3],
  [-14, -13.55],
] as const;
/** Over the eastern screen no pier: one wide cove. */
const sides = [
  { face: X0 + DEEP, wall: X0, dir: 1, piers: PIERS },
  { face: X1 - DEEP, wall: X1, dir: -1, piers: PIERS.filter((p) => p[0] !== -8.4) },
] as const;
const SPRING = 2.3;
const CROWN = 2.95;
const HEAD = 3.2;
const WARM: Rgb = [1, 0.7, 0.42];

/** Pier, brass pilaster and the arches between them on one side. */
function arcade(r: RoomKit, { face, wall, dir, piers }: (typeof sides)[number]): void {
  const { navy, brass, marbleDark, marble } = r.m;
  const mid = (face + wall) / 2;
  const slab = (
    m: MaterialId,
    out: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    bevel = 0.008,
  ) => {
    const [a, b] = [Math.min(wall, face + dir * out), Math.max(wall, face + dir * out)];
    r.slab(m, [a, y0, z0], [b, y1, z1], bevel);
  };
  for (const [z0, z1] of piers) {
    slab(navy, 0, 0, HEAD, z0, z1, 0.004);
    slab(marbleDark, 0.035, 0, 0.3, z0 + 0.002, Math.min(z1, Z1 - 0.002), 0.012);
    const zc = (z0 + z1) / 2;
    if (z1 - z0 < 0.6) continue;
    // A fluted pilaster with a foot and a capital.
    for (const s of [-1, 0, 1])
      r.mesh(brass).pipe(
        [
          [face, 0.34, zc + s * 0.085],
          [face, 2.22, zc + s * 0.085],
        ],
        0.032,
        10,
      );
    for (const [y, h, w] of [
      [0.33, 0.035, 0.16],
      [2.24, 0.02, 0.14],
      [2.295, 0.03, 0.18],
    ] as const)
      slab(brass, 0.05, y - h, y + h, zc - w, zc + w);
  }
  for (let i = 1; i < piers.length; i++) {
    const [b, a] = [piers[i - 1]![0], piers[i]![1]];
    const [zc, half] = [(a + b) / 2, (b - a) / 2];
    const y = (t: number): number => SPRING + Math.sin(t * Math.PI) ** 0.7 * (CROWN - SPRING);
    const curve: V3[] = [];
    for (let k = 0; k < 14; k++) {
      const [t0, t1] = [k / 14, (k + 1) / 14];
      const z = (t: number): number => zc - Math.cos(t * Math.PI) * half;
      r.mesh(navy).prism(
        [
          [z(t0), y(t0)],
          [z(t1), y(t1)],
          [z(t1), HEAD],
          [z(t0), HEAD],
        ],
        [mid, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        DEEP / 2,
      );
      curve.push([face + dir * 0.005, y(t0), z(t0)]);
    }
    curve.push([face + dir * 0.005, SPRING, b]);
    r.mesh(brass).pipe(curve, 0.016, 8);
    // A sill, and behind it light that washes up the wall.
    slab(marble, 0.02, 0.62, 0.68, a, b, 0.012);
    slab(navy, -0.06, 0, 0.62, a, b, 0.004);
    const x = wall + dir * 0.09;
    r.glow([5, 2.8, 1.2]).box([x, 0.705, zc], [0.02, 0.012, half - 0.14], 0.006);
    r.slab(
      brass,
      [x + dir * 0.035 - 0.008, 0.68, a + 0.1],
      [x + dir * 0.035 + 0.008, 0.76, b - 0.1],
      0.004,
    );
    shine(r, [wall + dir * 0.2, 0.8, zc], { tint: WARM, strength: 0.4, range: 4, outer: 1.3 }, [
      -dir * 0.25,
      0.97,
      0,
    ]);
  }
  slab(marbleDark, 0.05, HEAD, HEAD + 0.1, Z0, Z1, 0.02);
  slab(brass, 0.07, HEAD + 0.04, HEAD + 0.06, Z0, Z1, 0.004);
}

/** Coloured glass in diamonds, in a frame with a pointed top. Lit from behind. */
function window(r: RoomKit): void {
  const { brass, walnut, marbleDark } = r.m;
  const z = Z0 + DEEP;
  r.slab(walnut, [24, 0, Z0], [28.45, 1.5, z], 0.012);
  for (let x = 24.15; x < 28.3; x += 0.62)
    r.slab(marbleDark, [x + 0.04, 0.55, z], [x + 0.54, 1.35, z + 0.012], 0.006);
  r.slab(brass, [23.98, 1.5, Z0], [28.47, 1.56, z + 0.04], 0.012);
  r.slab(walnut, [24.6, 1.56, Z0], [27.7, 3.12, z - 0.06], 0.008);
  const colours: Rgb[] = [
    [0.8, 0.06, 0.04],
    [0.05, 0.18, 0.8],
    [0.85, 0.48, 0.06],
    [0.04, 0.45, 0.28],
  ];
  const glass = colours.map((c) => r.glow(c, [0.05, 0.05, 0.05]));
  const [cx, cy, w, h] = [MID, 2.3, 0.3, 0.42];
  for (let i = -5; i <= 5; i++)
    for (let k = -4; k <= 4; k++) {
      if ((i + k) % 2) continue;
      const [x, y] = [cx + (i * w) / 2, cy + (k * h) / 2];
      // Inside the pointed arch only.
      if (Math.abs(x - cx) > 1.3 || y < 1.75 || y > 2.95 - Math.abs(x - cx) * 0.35) continue;
      const ring = Math.max(Math.abs(i), Math.abs(k));
      glass[ring % colours.length]!.prism(
        [
          [-w / 2 + 0.016, 0],
          [0, -h / 2 + 0.022],
          [w / 2 - 0.016, 0],
          [0, h / 2 - 0.022],
        ],
        [x, y, z - 0.055],
        [1, 0, 0],
        [0, 1, 0],
        0.004,
      );
    }
  const bar = (path: V3[], radius: number): void => r.mesh(brass).pipe(path, radius, 8);
  bar(
    [
      [24.72, 1.58, z - 0.03],
      [24.72, 2.55, z - 0.03],
      [MID, 3.1, z - 0.03],
      [27.58, 2.55, z - 0.03],
      [27.58, 1.58, z - 0.03],
    ],
    0.04,
  );
  for (const s of [-1, 1])
    bar(
      [
        [MID + s * 0.75, 1.58, z - 0.04],
        [MID + s * 0.75, 2.8, z - 0.04],
      ],
      0.014,
    );
  shine(
    r,
    [MID, 2.4, z + 0.12],
    { tint: [0.9, 0.6, 0.9], strength: 0.2, range: 3.5, outer: 1.4 },
    [0, -0.6, 0.8],
  );
}

/** Steps, plinth, the tower under its dome, one cable to one socket behind one very small fence. */
function altar(r: RoomKit): Part {
  const {
    marble,
    marbleDark,
    brass,
    paintBeige,
    plasticBlack,
    cableBlack,
    plasticWhite,
    fabricRed,
  } = r.m;
  r.slab(marbleDark, [24.4, 0, Z0 + DEEP], [27.9, 0.16, -13.15], 0.02);
  r.slab(marble, [24.75, 0.16, Z0 + DEEP], [27.55, 0.32, -13.17], 0.02);
  r.slab(marble, [25.4, 0.32, -13.66], [26.9, 0.84, -13.19], 0.012);
  r.slab(marbleDark, [25.36, 0.84, -13.69], [26.94, 0.9, -13.16], 0.012);
  r.slab(brass, [25.46, 0.4, -13.19], [26.84, 0.42, -13.183], 0.002, false);
  r.slab(brass, [25.46, 0.74, -13.19], [26.84, 0.76, -13.183], 0.002, false);
  // A cloth over the middle, and the cushion for offerings.
  r.slab(fabricRed, [25.85, 0.901, -13.68], [26.45, 0.906, -13.158], 0, false);
  r.slab(fabricRed, [25.85, 0.55, -13.158], [26.45, 0.906, -13.152], 0, false);
  r.slab(brass, [25.85, 0.55, -13.152], [26.45, 0.575, -13.148], 0, false);
  r.slab(fabricRed, [26.6, 0.9, -13.4], [26.9, 0.94, -13.2], 0.018);

  const f = piece(r, [MID, 0.906, -13.43], 0);
  f.lathe(
    brass,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.27],
      [0.02, 0.27],
      [0.045, 0.235],
      [0.045, 0.001],
    ],
    36,
  );
  f.box(paintBeige, [0, 0.3, 0], [0.095, 0.25, 0.16], 0.012);
  for (let i = 0; i < 3; i++)
    f.box(plasticBlack, [0, 0.47 - i * 0.032, 0.161], [0.068, 0.004, 0.002], 0, 0, false);
  f.box(plasticWhite, [0, 0.34, 0.162], [0.072, 0.02, 0.003], 0.002);
  for (let i = 0; i < 6; i++)
    f.box(plasticBlack, [0, 0.2 - i * 0.022, 0.161], [0.06, 0.003, 0.002], 0, 0, false);
  // The dome: a straight glass wall and a cap.
  r.mesh(r.kit.shared(DOME), false).lathe(
    [
      [0.045, 0.245],
      [0.58, 0.245],
      [0.66, 0.22],
      [0.72, 0.15],
      [0.75, 0.001],
    ],
    36,
    f.p(0, 0, 0),
    "y",
  );
  for (const y of [0.06, 0.58])
    f.lathe(
      brass,
      [0, 0, 0],
      [
        [y - 0.012, 0.247],
        [y, 0.258],
        [y + 0.012, 0.247],
      ],
      36,
    );
  f.lathe(
    brass,
    [0, 0, 0],
    [
      [0.745, 0.04],
      [0.77, 0.015],
      [0.79, 0.032],
      [0.815, 0.001],
    ],
    16,
  );
  // LEDs that blink as if everything were fine.
  const leds = new Quick();
  leds.box([0, 0, 0], [0.007, 0.007, 0.003]);
  const green = movable(r, [[leds, r.kit.glow([0.2, 5, 1])]], 3);
  const at = [0, 1, 2].map((i) => f.p(-0.045 + i * 0.045, 0.4, 0.164));
  const place = (i: number, on: number): void => {
    const o = i * 16;
    green.matrices[o] = green.matrices[o + 5] = green.matrices[o + 10] = on;
    green.matrices[o + 12] = at[i]![0];
    green.matrices[o + 13] = at[i]![1];
    green.matrices[o + 14] = at[i]![2];
  };
  for (let i = 0; i < 3; i++) place(i, 1);
  green.write();

  // The cable.
  r.mesh(cableBlack).pipe(
    [
      [MID + 0.06, 1.0, -13.6],
      [MID + 0.45, 0.93, -13.63],
      [26.97, 0.9, -13.62],
      [27.0, 0.4, -13.55],
      [27.25, 0.34, -13.55],
      [27.7, 0.335, -13.58],
      [27.95, 0.18, -13.6],
      [28.18, 0.1, -13.55],
      [28.18, 0.22, -13.66],
    ],
    0.014,
    8,
  );
  r.slab(plasticWhite, [28.1, 0.18, Z0 + DEEP], [28.26, 0.34, Z0 + DEEP + 0.03], 0.008);
  for (let x = 27.98; x <= 28.4; x += 0.07) {
    r.mesh(brass).pipe(
      [
        [x, 0, -13.38],
        [x, 0.2, -13.38],
      ],
      0.007,
      6,
    );
    r.mesh(brass, false).box([x, 0.21, -13.38], [0.012, 0.014, 0.012], 0.006);
  }
  r.mesh(brass).pipe(
    [
      [27.96, 0.16, -13.38],
      [28.42, 0.16, -13.38],
      [28.42, 0.16, -13.68],
    ],
    0.008,
    6,
  );

  // The spotlight, on a brass rose in the ceiling.
  r.mesh(brass).lathe(
    [
      [TOP - 0.2, 0.001],
      [TOP - 0.2, 0.07],
      [TOP - 0.06, 0.09],
      [TOP - 0.03, 0.2],
      [TOP - 0.002, 0.22],
    ],
    24,
    [MID, 0, -12.6],
    "y",
  );
  r.glow([9, 8, 6]).box([MID, TOP - 0.205, -12.6], [0.04, 0.004, 0.04], 0.002);
  shine(
    r,
    [MID, TOP - 0.25, -12.6],
    { tint: [1, 0.93, 0.8], strength: 0.9, range: 5, outer: 0.42 },
    [0, -0.95, -0.32],
  );

  let step = -1;
  return {
    update(_, time) {
      const now = Math.floor(time * 3);
      if (now === step) return;
      step = now;
      place(1, now % 2);
      place(2, now % 7 < 5 ? 1 : 0);
      green.write();
    },
  };
}
const DOME = { baseColor: [0.75, 0.85, 0.9] as Rgb, roughness: 0.03, opacity: 0.07 };

/** A candle lamp on a brass stick. */
function candle(r: RoomKit, x: number, y: number, z: number, h: number): void {
  const { brass, ceramic } = r.m;
  r.mesh(brass).lathe(
    [
      [0, 0.001],
      [0, 0.09],
      [0.02, 0.08],
      [0.035, 0.018],
      [h, 0.012],
      [h + 0.015, 0.05],
      [h + 0.025, 0.001],
    ],
    14,
    [x, y, z],
    "y",
  );
  r.mesh(ceramic).pipe(
    [
      [x, y + h, z],
      [x, y + h + 0.2, z],
    ],
    0.024,
    10,
  );
  r.glow([10, 5.5, 1.6]).box([x, y + h + 0.235, z], [0.012, 0.028, 0.012], 0.011);
}

/** Two short pews, and the runner between them. */
function pews(r: RoomKit): void {
  const { walnut, fabricRed, brass } = r.m;
  for (const x of [24.8, 27.5]) {
    const f = piece(r, [x, 0, -4.35], Math.PI);
    f.box(walnut, [0, 0.43, 0], [0.5, 0.03, 0.2], 0.01);
    f.box(fabricRed, [0, 0.475, 0.01], [0.44, 0.018, 0.16], 0.014);
    f.box(walnut, [0, 0.76, -0.19], [0.5, 0.17, 0.022], 0.012, x > MID ? 0.012 : 0);
    for (const u of [-0.53, 0.53]) {
      f.box(walnut, [u, 0.47, -0.02], [0.03, 0.47, 0.22], 0.012);
      f.box(brass, [u, 0.965, -0.02], [0.026, 0.02, 0.06], 0.014);
    }
    f.box(walnut, [0, 0.2, -0.02], [0.49, 0.025, 0.02], 0.006);
  }
  r.slab(fabricRed, [MID - 0.55, 0.001, -13.1], [MID + 0.55, 0.012, -2.42], 0, false);
  for (const s of [-1, 1])
    r.slab(
      brass,
      [MID + s * 0.45 - 0.018, 0.012, -13.1],
      [MID + s * 0.45 + 0.018, 0.015, -2.42],
      0,
      false,
    );
}

function lectern(r: RoomKit): void {
  const { walnut, brass } = r.m;
  const f = piece(r, [23.7, 0, -12.9], 0);
  f.box(walnut, [0, 0.03, 0], [0.24, 0.03, 0.19], 0.012);
  f.box(walnut, [0, 0.54, 0], [0.065, 0.49, 0.05], 0.015);
  f.box(walnut, [0, 1.05, 0], [0.26, 0.028, 0.2], 0.01);
  f.box(brass, [0, 1.084, 0.194], [0.25, 0.012, 0.006], 0.003);
  f.pipe(
    brass,
    [
      [0.24, 1.05, 0.15],
      [0.3, 0.7, 0.2],
      [0.18, 0.5, 0.12],
      [0.07, 0.6, 0.04],
    ],
    0.006,
    6,
  );
}

export const controlplane: Design = {
  solids: [
    ...sides.flatMap(({ face, wall, piers }) =>
      piers.map(([z0, z1]) => solid(Math.min(face, wall), 0, z0, Math.max(face, wall), HEAD, z1)),
    ),
    solid(24, 0, Z0, 28.45, 1.5, Z0 + DEEP),
    solid(24.4, 0, Z0 + DEEP, 27.9, 0.16, -13.15),
    solid(25.36, 0, -13.69, 26.94, 0.9, -13.16),
    solid(27.95, 0, -13.7, 28.45, 0.22, -13.36),
    solid(23.44, 0, -13.1, 23.96, 1.08, -12.7),
    solid(24.25, 0, -4.6, 25.35, 0.95, -4.12),
    solid(26.95, 0, -4.6, 28.05, 0.95, -4.12),
  ],
  build(r) {
    for (const side of sides) arcade(r, side);
    window(r);
    pews(r);
    lectern(r);
    candle(r, 24.6, 0.16, -13.35, 0.55);
    candle(r, 27.7, 0.16, -13.5, 0.75);
    candle(r, 25.55, 0.9, -13.45, 0.16);
    for (const x of [24.6, 27.7])
      shine(
        r,
        [x, 1.5, -13.25],
        { tint: [1, 0.62, 0.3], strength: 0.1, range: 2.6, outer: 1.4 },
        [0, -0.9, -0.4],
      );
    // The little niche for the relic.
    r.slab(r.m.marble, [X1 - DEEP - 0.14, 1.02, -4.75], [X1 - DEEP, 1.07, -4.25], 0.01);
    for (const z of [-4.68, -4.32])
      r.slab(r.m.brass, [X1 - DEEP - 0.09, 0.93, z - 0.012], [X1 - DEEP, 1.02, z + 0.012], 0.006);
    // Ribs across the ceiling, on the piers.
    for (const z of [-4.5, -8, -11.7]) {
      r.slab(r.m.walnut, [X0, TOP - 0.14, z - 0.11], [X1, TOP - 0.002, z + 0.11], 0.02);
      for (const s of [-1, 1])
        r.slab(
          r.m.brass,
          [X0, TOP - 0.148, z + s * 0.08 - 0.01],
          [X1, TOP - 0.136, z + s * 0.08 + 0.01],
          0.003,
          false,
        );
    }
    for (const z of [-3.6, -8, -11.2])
      downlight(r, [MID - 1.3, TOP - (z === -8 ? 0.14 : 0), z], {
        tint: WARM,
        strength: 0.7,
        range: 6,
      });
    return [altar(r)];
  },
};
