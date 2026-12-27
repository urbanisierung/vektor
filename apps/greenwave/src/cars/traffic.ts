/** Those who cross at red: a cab, a van, a bus. As large as the sim has them (`VEHICLES_HALF`), facing -z. */
import type { Rgb } from "@vektor/engine";
import { LANES, NEAR, Own, VEHICLE_STRIDE, VEHICLES_HALF } from "@vektor/greenwave-wasm";
import { Mesher, type V3 } from "@vektor/shell";
import { type Part, shine, type Stage } from "../part";

export interface Look {
  paint: Mesher;
  glass: Mesher;
  dark: Mesher;
  white: Mesher;
  red: Mesher;
  /** Lit from inside. */
  sign: Mesher;
}
type P2 = readonly [number, number];
/** Three of them, as large as `VEHICLES_HALF` tells, and what they are painted with. */
export interface Vehicles {
  looks: readonly [Look, Look, Look];
  paints: readonly [Rgb, Rgb, Rgb];
}
export const look = (): Look => ({
  paint: new Mesher(),
  glass: new Mesher(),
  dark: new Mesher(),
  white: new Mesher(),
  red: new Mesher(),
  sign: new Mesher(),
});

/** A side view (z, y), as wide as `half`, drawn in towards the roof by `lean` from height `waist` on. */
export function hull(
  m: Mesher,
  outline: readonly P2[],
  half: number,
  waist: number,
  lean: number,
): void {
  const at = (side: number, [z, y]: P2): V3 => [
    side * (half - lean * Math.max(0, y - waist)),
    y,
    z,
  ];
  for (const side of [-1, 1])
    m.face(
      outline.map((p) => at(side, p)),
      [side, 0, 0],
    );
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    // Outlines run clockwise seen from the right: from the nose over the roof to the tail.
    m.face([at(-1, p), at(1, p), at(1, q), at(-1, q)], [0, q[0] - p[0], p[1] - q[1]]);
  });
}
/** A pane on each side, just over the skin. */
export function panes(
  m: Mesher,
  outline: readonly P2[],
  half: number,
  waist: number,
  lean: number,
): void {
  for (const side of [-1, 1])
    m.face(
      outline.map(([z, y]): V3 => [side * (half + 0.006 - lean * Math.max(0, y - waist)), y, z]),
      [side, 0, 0],
    );
}
export function wheels(l: Look, half: number, zs: readonly number[], r: number): void {
  for (const z of zs)
    for (const side of [-1, 1]) {
      const m = new Mesher();
      m.lathe(
        [
          [-0.12, r - 0.03],
          [-0.1, r],
          [0.1, r],
          [0.12, r - 0.03],
          [0.12, 0],
        ],
        20,
        [0, 0, 0],
        "x",
      );
      l.dark.append(m, { at: [side * (half - 0.1), r, z] }, side < 0);
      const cap = new Mesher();
      cap.lathe(
        [
          [0.1, r * 0.62],
          [0.13, r * 0.55],
          [0.125, 0],
        ],
        14,
        [0, 0, 0],
        "x",
      );
      l.white.append(cap, { at: [side * (half - 0.1), r, z] }, side < 0);
    }
}
export function lamps(l: Look, half: number, long: number, y: number, tail = y): void {
  for (const side of [-1, 1]) {
    l.sign.box([side * (half - 0.24), y, -long - 0.005], [0.16, 0.07, 0.03], 0.02);
    l.red.box([side * (half - 0.16), tail, long + 0.005], [0.1, 0.09, 0.03], 0.02);
  }
}

function cab(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[0];
  hull(
    l.paint,
    [
      [-long, 0.3],
      [-long, 0.72],
      [-long + 0.15, 0.82],
      [-1.15, 0.95],
      [-0.45, 1.42],
      [0.9, 1.46],
      [1.65, 1.02],
      [long - 0.1, 0.98],
      [long, 0.75],
      [long, 0.3],
    ],
    half,
    0.9,
    0.34,
  );
  panes(
    l.glass,
    [
      [-0.92, 1.0],
      [-0.4, 1.36],
      [0.85, 1.39],
      [1.4, 1.04],
    ],
    half,
    0.9,
    0.34,
  );
  for (const [a, b] of [
    [
      [-1.1, 0.985],
      [-0.48, 1.4],
    ],
    [
      [1.62, 1.04],
      [0.95, 1.435],
    ],
  ] as const) {
    const out = Math.sign(a[0]);
    l.glass.face(
      [
        [-0.72, a[1] + 0.012, a[0] + out * 0.006],
        [0.72, a[1] + 0.012, a[0] + out * 0.006],
        [0.62, b[1] + 0.006, b[0] + out * 0.006],
        [-0.62, b[1] + 0.006, b[0] + out * 0.006],
      ],
      [0, 1, out],
    );
  }
  l.dark.box([0, 0.36, -long - 0.02], [half - 0.12, 0.1, 0.05], 0.03);
  l.dark.box([0, 0.36, long + 0.02], [half - 0.12, 0.1, 0.05], 0.03);
  // The sign on the roof.
  l.sign.box([0, 1.55, 0.25], [0.42, 0.09, 0.1], 0.03);
  lamps(l, half, long, 0.66, 0.78);
  wheels(l, half, [-1.45, 1.45], 0.34);
  return l;
}
function van(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[1];
  hull(
    l.paint,
    [
      [-long, 0.35],
      [-long, 0.95],
      [-long + 0.75, 1.2],
      [-long + 1.35, 2.25],
      [-long + 1.8, 2.4],
      [long, 2.4],
      [long, 0.35],
    ],
    half,
    1.2,
    0.05,
  );
  panes(
    l.glass,
    [
      [-long + 0.95, 1.25],
      [-long + 1.42, 2.1],
      [-long + 2.2, 2.1],
      [-long + 2.2, 1.25],
    ],
    half,
    1.2,
    0.05,
  );
  l.glass.face(
    [
      [-0.88, 1.27, -long + 0.77],
      [0.88, 1.27, -long + 0.77],
      [0.84, 2.2, -long + 1.3],
      [-0.84, 2.2, -long + 1.3],
    ],
    [0, 0.4, -1],
  );
  l.dark.box([0, 0.42, -long - 0.02], [half - 0.1, 0.12, 0.05], 0.03);
  l.dark.box([0, 0.42, long + 0.02], [half - 0.1, 0.12, 0.05], 0.03);
  lamps(l, half, long, 0.8, 1.1);
  wheels(l, half, [-1.85, 1.75], 0.37);
  return l;
}
function bus(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[2];
  l.paint.box([0, 1.72, 0], [half, 1.38, long], 0.12);
  for (const side of [-1, 1])
    for (let z = -long + 0.35; z < long - 1.2; z += 1.45)
      l.sign.face(
        [
          [side * (half + 0.006), 1.35, z],
          [side * (half + 0.006), 2.45, z],
          [side * (half + 0.006), 2.45, z + 1.33],
          [side * (half + 0.006), 1.35, z + 1.33],
        ],
        [side, 0, 0],
      );
  l.glass.box([0, 1.75, -long], [half - 0.12, 0.72, 0.012]);
  l.sign.box([0, 2.78, -long - 0.004], [half - 0.3, 0.14, 0.012]);
  l.dark.box([0, 0.42, 0], [half - 0.04, 0.16, long - 0.05], 0.03);
  lamps(l, half, long, 0.75, 1.0);
  wheels(l, half, [-3.6, 2.9], 0.48);
  return l;
}

export const newYork = (): Vehicles => ({
  looks: [cab(), van(), bus()],
  paints: [
    [0.72, 0.36, 0.008],
    [0.55, 0.55, 0.54],
    [0.6, 0.62, 0.66],
  ],
});
/** The sim keeps their underside this far from the road. */
const RIDE = 0.25;
const COUNT = NEAR * LANES;

export function createTraffic({ engine, sim }: Stage, vehicles = newYork): Part {
  const { looks, paints } = vehicles();
  // Per kind a set of matrices: only the kind that comes has a size.
  const transforms = engine.createTransforms(COUNT * 3);
  const matrices = new Float32Array(COUNT * 48);
  const glass = engine.addMaterial({
    baseColor: [0.01, 0.012, 0.014],
    roughness: 0.06,
    clearcoat: 1,
  });
  const dark = engine.addMaterial({ baseColor: [0.015, 0.015, 0.016], roughness: 0.7 });
  const white = engine.addMaterial({ baseColor: [0.4, 0.4, 0.42], roughness: 0.35, metallic: 0.8 });
  const red = engine.addMaterial({ baseColor: [0.2, 0.01, 0.01], emissive: [7, 0.1, 0.05] });
  const signs = [
    engine.addMaterial({ baseColor: [0.4, 0.4, 0.38], emissive: [13, 11.5, 8.5] }),
    engine.addMaterial({ baseColor: [0.4, 0.4, 0.38], emissive: [13, 12.5, 11] }),
    engine.addMaterial({ baseColor: [0.4, 0.4, 0.38], emissive: [2.6, 2.5, 2.1] }),
  ];
  looks.forEach((l, kind) => {
    const instances = Uint32Array.from({ length: COUNT }, (_, i) => i * 3 + kind);
    const add = (m: Mesher, material: typeof glass, shadow = false): void => {
      if (m.triangles)
        engine.addBatch({
          mesh: engine.addMesh(m.build(30)),
          material,
          transforms,
          instances,
          castsShadow: shadow,
        });
    };
    add(
      l.paint,
      engine.addMaterial({ baseColor: paints[kind]!, roughness: 0.4, clearcoat: 0.8 }),
      true,
    );
    add(l.glass, glass);
    add(l.dark, dark);
    add(l.white, white);
    add(l.red, red);
    add(l.sign, signs[kind]!);
  });
  const { lights } = engine;
  return {
    update() {
      const { floats } = sim;
      matrices.fill(0);
      for (let i = 0; i < COUNT; i++) {
        const o = Own.vehicles + i * VEHICLE_STRIDE;
        const kind = floats[o + 5]! - 1;
        if (kind < 0) continue;
        const [x, y, z] = [floats[o]!, floats[o + 1]!, floats[o + 2]!];
        const [ax, az] = [floats[o + 3]!, floats[o + 4]!];
        const [, high, long] = VEHICLES_HALF[kind as 0 | 1 | 2];
        const m = (i * 3 + kind) * 16;
        // -z of the model goes ahead.
        matrices[m] = -az;
        matrices[m + 2] = ax;
        matrices[m + 5] = 1;
        matrices[m + 8] = -ax;
        matrices[m + 10] = -az;
        matrices[m + 12] = x;
        matrices[m + 13] = y - high - RIDE;
        matrices[m + 14] = z;
        matrices[m + 15] = 1;
        const nose = long + 0.2;
        shine(
          lights,
          x + ax * nose,
          y - high + 0.55,
          z + az * nose,
          32,
          110,
          104,
          92,
          ax,
          -0.08,
          az,
          0.87,
          0.98,
        );
      }
      transforms.write(matrices);
    },
  };
}
