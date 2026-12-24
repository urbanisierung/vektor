/** The others in the air, where the sim says: helicopters, small aircraft, airliners, a blimp, with their lamps. */
import type { Engine, MeshData, Rgb, Transforms } from "@vektor/engine";
import { Other, OTHER_STRIDE, Plane, TRAFFIC, World } from "@vektor/hudson-wasm";
import { Mesher, type Sim, type V3 } from "@vektor/shell";
import type { Part } from "../game";

type Kind = (typeof Other)[keyof typeof Other];

/** A body of revolution along +x: (where, radius). */
const hull = (m: Mesher, profile: readonly (readonly [number, number])[], at: V3, sides = 10) =>
  m.lathe(profile, sides, at, "x");

/** From nose towards +x to the sim's nose towards -z. */
function turned(from: Mesher): MeshData {
  const to = new Mesher();
  to.append(from, { at: [0, 0, 0], yaw: Math.PI / 2 });
  return to.build(35);
}

/** Built nose towards +x, returned in the sim's axes: x right, y up, -z forward. */
export function airMesh(kind: Kind): { body: MeshData; trim: MeshData; lamps: MeshData } {
  const body = new Mesher();
  const trim = new Mesher();
  let half = 5;
  let tail = -4;
  if (kind === Other.airliner) {
    half = 19;
    tail = -19;
    hull(
      body,
      [
        [-20, 0.1],
        [-13, 1.6],
        [-4, 2],
        [14, 2],
        [18, 1.4],
        [20, 0.1],
      ],
      [0, 0, 0],
    );
    // Swept wings and tail planes.
    for (const side of [-1, 1]) {
      body.prism(
        [
          [3, 0],
          [-4, side * 19],
          [-6.5, side * 19],
          [-4, 0],
        ],
        [0, -0.6, 0],
        [1, 0, 0],
        [0, 0, 1],
        0.2,
      );
      body.prism(
        [
          [-14, 0],
          [-18, side * 6.5],
          [-19.5, side * 6.5],
          [-18, 0],
        ],
        [0, 0.6, 0],
        [1, 0, 0],
        [0, 0, 1],
        0.12,
      );
      hull(
        trim,
        [
          [-1.5, 0.6],
          [-1, 1],
          [2, 1.1],
          [2.2, 0.2],
        ],
        [0.5, -1.8, side * 6.5],
        8,
      );
    }
    trim.prism(
      [
        [-13, 0],
        [-18, 6.5],
        [-20, 6.5],
        [-18.5, 0],
      ],
      [0, 1.5, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.18,
    );
  } else if (kind === Other.blimp) {
    half = 9;
    tail = -30;
    hull(
      body,
      [
        [-30, 0.2],
        [-22, 4],
        [-8, 7.4],
        [6, 8],
        [20, 6],
        [28, 3],
        [30, 0.2],
      ],
      [0, 0, 0],
      16,
    );
    for (const [y, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const fin: [number, number][] = [
        [-19, 4],
        [-25, 9],
        [-29, 9],
        [-27, 2],
      ];
      trim.prism(fin, [0, 0, 0], [1, 0, 0], [0, y, z], 0.25);
    }
    trim.box([4, -8.8, 0], [4, 1.1, 1.3], 0.4);
  } else if (kind === Other.heli) {
    half = 2;
    tail = -7;
    hull(
      body,
      [
        [-1.8, 0.3],
        [-1, 1.1],
        [1, 1.3],
        [2.2, 0.9],
        [2.8, 0.1],
      ],
      [0, 0, 0],
    );
    body.box([-4.3, 0.3, 0], [2.6, 0.18, 0.16]);
    trim.box([-6.7, 0.9, 0], [0.35, 0.9, 0.08]);
    trim.box([0, 1.75, 0], [0.25, 0.3, 0.25]);
    trim.box([0, 2.05, 0], [5.4, 0.04, 0.2], 0, 0.6);
    trim.box([0, 2.05, 0], [5.4, 0.04, 0.2], 0, 2.2);
    for (const side of [-1, 1]) trim.box([0.2, -1.6, side * 1.1], [1.8, 0.07, 0.07]);
  } else {
    // The small ones: high wing; the seaplane on floats.
    half = kind === Other.sea ? 7 : 5.5;
    const s = half / 5.5;
    hull(
      body,
      [
        [-5.5 * s, 0.08],
        [-2 * s, 0.55],
        [0, 0.75],
        [1.8 * s, 0.7],
        [2.6 * s, 0.1],
      ],
      [0, 0, 0],
      8,
    );
    body.box([0.2, 0.8, 0], [0.75 * s, 0.07, half]);
    body.box([-5 * s, 0.2, 0], [0.45, 0.04, 1.7 * s]);
    trim.prism(
      [
        [-4.2 * s, 0],
        [-5.2 * s, 1.6],
        [-5.7 * s, 1.6],
        [-5.5 * s, 0],
      ],
      [0, 0.2, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.05,
    );
    for (const side of [-1, 1]) {
      if (kind === Other.sea)
        hull(
          trim,
          [
            [-2.8, 0.05],
            [-1, 0.35],
            [2, 0.38],
            [3.2, 0.05],
          ],
          [0, -1.6, side * 1.4],
          8,
        );
      else trim.box([0.3, -1, side * 1.1], [0.28, 0.28, 0.12], 0.08);
    }
  }
  const lamps = new Mesher();
  const tip = kind === Other.airliner ? 19 : half;
  const back = kind === Other.airliner ? -5 : 0;
  // The flashing white ones: wing tips and tail.
  for (const [x, z] of [
    [back, -tip],
    [back, tip],
    [tail, 0],
  ] as const) {
    lamps.box([x, kind === Other.light || kind === Other.sea ? 0.85 : 0, z], [0.22, 0.22, 0.22]);
  }
  return { body: turned(body), trim: turned(trim), lamps: turned(lamps) };
}

/** Whether the white lamps of the `i`th aircraft are lit now. */
export const lampBlink = (time: number, i: number): boolean => (time * 0.9 + i * 0.37) % 1 < 0.08;

/** Writes the matrix of the `slot`th of `out` from the floats of one other, at `from`. */
export function place(out: Float32Array, slot: number, floats: Float32Array, from: number): void {
  const x = floats[from + 3]!;
  const y = floats[from + 4]!;
  const z = floats[from + 5]!;
  const w = floats[from + 6]!;
  const o = slot * 16;
  out[o] = 1 - 2 * (y * y + z * z);
  out[o + 1] = 2 * (x * y + z * w);
  out[o + 2] = 2 * (x * z - y * w);
  out[o + 4] = 2 * (x * y - z * w);
  out[o + 5] = 1 - 2 * (x * x + z * z);
  out[o + 6] = 2 * (y * z + x * w);
  out[o + 8] = 2 * (x * z + y * w);
  out[o + 9] = 2 * (y * z - x * w);
  out[o + 10] = 1 - 2 * (x * x + y * y);
  out[o + 12] = floats[from]!;
  out[o + 13] = floats[from + 1]!;
  out[o + 14] = floats[from + 2]!;
  out[o + 15] = 1;
}

/** Body colours by `Other`; an airliner's and a blimp's are nobody's. */
const COLOURS: readonly (readonly [body: Rgb, trim: Rgb])[] = [
  [
    [0.06, 0.1, 0.22],
    [0.02, 0.02, 0.02],
  ],
  [
    [0.75, 0.76, 0.78],
    [0.5, 0.06, 0.04],
  ],
  [
    [0.8, 0.81, 0.83],
    [0.05, 0.2, 0.3],
  ],
  [
    [0.55, 0.57, 0.6],
    [0.05, 0.25, 0.22],
  ],
  [
    [0.85, 0.6, 0.05],
    [0.7, 0.71, 0.72],
  ],
];

export function createAir(engine: Engine, sim: Sim): Part {
  const all = new Uint32Array(Array.from({ length: TRAFFIC }, (_, i) => i));
  const batch = (mesh: MeshData, baseColor: Rgb, emissive: Rgb, transforms: Transforms): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial({ baseColor, emissive, roughness: 0.35 }),
      transforms,
      instances: all,
      castsShadow: false,
    });
  };
  const kinds = Object.values(Other).map((kind) => {
    const { body, trim, lamps } = airMesh(kind);
    const transforms = engine.createTransforms(TRAFFIC);
    const lit = engine.createTransforms(TRAFFIC);
    batch(body, COLOURS[kind]![0], [0, 0, 0], transforms);
    batch(trim, COLOURS[kind]![1], [0, 0, 0], transforms);
    batch(lamps, [0.1, 0.1, 0.1], [30, 30, 32], lit);
    return {
      kind,
      transforms,
      lit,
      matrices: new Float32Array(TRAFFIC * 16),
      flashes: new Float32Array(TRAFFIC * 16),
      used: 0,
    };
  });
  return {
    update(_dt, time) {
      const { floats, words } = sim;
      const count = Math.min(words[World.trafficCount]!, TRAFFIC);
      for (let k = 0; k < kinds.length; k++) {
        const set = kinds[k]!;
        let used = 0;
        for (let i = 0; i < count; i++) {
          if (words[World.traffic + i] !== set.kind) continue;
          const from = Plane.traffic + i * OTHER_STRIDE;
          place(set.matrices, used, floats, from);
          if (lampBlink(time, i)) place(set.flashes, used, floats, from);
          else set.flashes.fill(0, used * 16, used * 16 + 16);
          used++;
        }
        // Nothing of this kind now or a frame ago: nothing to send.
        if (used === 0 && set.used === 0) continue;
        set.matrices.fill(0, used * 16);
        set.flashes.fill(0, used * 16);
        set.used = used;
        set.transforms.write(set.matrices);
        set.lit.write(set.flashes);
      }
    },
  };
}
