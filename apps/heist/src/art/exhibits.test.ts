import type { Engine, MeshData } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import * as ex from "./exhibits";
import { Kit } from "./kit";

interface Drawn {
  mesh: MeshData;
  matrix: Float32Array;
}

/** Records what would be drawn. */
function stub(): { kit: Kit; drawn: Drawn[] } {
  const meshes: MeshData[] = [];
  const drawn: Drawn[] = [];
  let materials = 0;
  const engine = {
    lights: { count: 0, data: new Float32Array(16) },
    beams: { count: 0, data: new Float32Array(12) },
    addMaterial: () => materials++,
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    createTransforms: () => {
      const matrix = new Float32Array(16);
      return { write: (m: Float32Array) => matrix.set(m), matrix };
    },
    addBatch: (desc: { mesh: number; transforms: { matrix: Float32Array } }) => {
      drawn.push({ mesh: meshes[desc.mesh]!, matrix: desc.transforms.matrix });
      return { visible: true };
    },
  } as unknown as Engine;
  return { kit: new Kit(engine), drawn };
}

function measure(build: (kit: Kit) => void) {
  const { kit, drawn } = stub();
  build(kit);
  kit.flush();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let finite = true;
  let worst = 0;
  for (const { mesh, matrix: m } of drawn) {
    const v = mesh.vertices;
    triangles += mesh.indices.length / 3;
    for (let o = 0; o < v.length; o += 8) {
      for (let k = 0; k < 8; k++) finite &&= Number.isFinite(v[o + k]);
      worst = Math.max(worst, Math.abs(Math.hypot(v[o + 3]!, v[o + 4]!, v[o + 5]!) - 1));
      for (let a = 0; a < 3; a++) {
        const p = m[a]! * v[o]! + m[4 + a]! * v[o + 1]! + m[8 + a]! * v[o + 2]! + m[12 + a]!;
        min[a] = Math.min(min[a]!, p);
        max[a] = Math.max(max[a]!, p);
      }
    }
  }
  return { min, max, triangles, finite, worst };
}

/** name, piece at the origin, lowest corner, highest corner, most triangles. */
type Case = [string, (kit: Kit) => void, number[], number[], number];
const O = [0, 0, 0] as const;
const cases: Case[] = [
  ...[0.36, 0.34, 0.91, 0.23].map((half, i): Case => [
    `vase ${i}`,
    (kit) => ex.vase(kit, 0, O, 1, 0, i),
    [-half, 0, -half],
    [half, 1.02, half],
    9000,
  ]),
  ["bust", (kit) => ex.bust(kit, 0, O, 0.72, 0), [-0.24, 0, -0.17], [0.24, 0.74, 0.17], 7500],
  ["torso", (kit) => ex.torsoSculpture(kit, 0, O, 0), [-0.45, 0, -0.45], [0.45, 2.25, 0.45], 6200],
  ["rings", (kit) => ex.ringSculpture(kit, 0, O, 0), [-0.75, 0, -0.65], [0.75, 2.42, 0.65], 15000],
  ["ammonite", (kit) => ex.ammonite(kit, 0, O, 1, 0), [-0.52, 0, -0.18], [0.52, 1.05, 0.22], 7000],
  ["coins", (kit) => ex.coinTray(kit, 0, O, 0), [-0.3, 0, -0.2], [0.3, 0.045, 0.2], 12000],
  [
    "painting",
    (kit) => ex.painting(kit, 0, O, 0, 1.2, 0.8, 0),
    [-0.73, -0.53, 0],
    [1.0, 0.53, 0.1],
    6000,
  ],
  [
    "bench",
    (kit) => ex.bench(kit, 0, O, [0.3, 0.23, 0.8]),
    [-0.31, 0, -0.81],
    [0.31, 0.47, 0.81],
    6000,
  ],
  [
    "rope",
    (kit) => ex.ropeBarrier(kit, 0, [-1, 0, 0], [1, 0, 0]),
    [-1.19, 0, -0.19],
    [1.19, 1.05, 0.19],
    8000,
  ],
  [
    "plinth",
    (kit) => ex.plinth(kit, 0, [0, 0.5, 0], [0.3, 0.5, 0.3]),
    [-0.3, 0, -0.3],
    [0.3, 1, 0.31],
    6000,
  ],
  [
    "case",
    (kit) => ex.caseGlassFrame(kit, 0, [0, 0.3, 0], [0.4, 0.3, 0.3]),
    [-0.41, -0.05, -0.31],
    [0.41, 0.61, 0.31],
    6000,
  ],
  ["engine", (kit) => ex.engine(kit, 0, O, 0), [-1.4, 0, -0.62], [1.32, 1.72, 0.62], 15000],
];

describe("exhibits", () => {
  it.each(cases)(
    "%s",
    (_, build, low, high, most) => {
      const m = measure(build);
      for (let a = 0; a < 3; a++) {
        expect(m.min[a]).toBeGreaterThanOrEqual(low[a]! - 1e-3);
        expect(m.max[a]).toBeLessThanOrEqual(high[a]! + 1e-3);
      }
      expect(m.finite).toBe(true);
      expect(m.worst).toBeLessThan(0.01);
      expect(m.triangles).toBeLessThanOrEqual(most);
      console.log(_, m.triangles);
    },
    60_000,
  );
});
