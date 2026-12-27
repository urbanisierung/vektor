/** The course's half of the lower storey of the Rainbow Bridge: the map leaves its roads there to the model (`models/bridge.ts`). */
import type { MaterialId, MeshData } from "@vektor/engine";
import { strip } from "@vektor/racing";
import { type Course, SPACING } from "../../../course/course";
import type { Stage } from "../../../part";
import { along, merge, wide } from "../../../street/along";

/** Middle of the bridge, its direction, and half of what the map leaves out. */
const [X, Z, DX, DZ, HALF] = [3150.8, 2552.9, 0.932, 0.3625, 401];
const STEP = 4;

function onBridge({ points }: Course): [number, number] {
  const on = (i: number): boolean => {
    const { x, z, deck } = points[i]!;
    const [dx, dz] = [x - X, z - Z];
    return deck && Math.abs(dx * DX + dz * DZ) < HALF && Math.abs(dz * DX - dx * DZ) < 25;
  };
  const all = points.map((_, i) => i).filter(on);
  return [(all[0] ?? 0) * SPACING, (all.at(-1) ?? 0) * SPACING];
}

export function createDeck({ engine, course }: Stage): void {
  const [from, to] = onBridge(course);
  if (to <= from) return;
  const road = along(course).lifted(0.02);
  const paint = along(course).lifted(0.035);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const asphalt = engine.addMaterial({
    baseColor: [0.045, 0.045, 0.048],
    roughness: 0.82,
    porosity: 1,
  });
  const white = engine.addMaterial({ baseColor: [0.62, 0.62, 0.6], roughness: 0.6 });
  const add = (mesh: MeshData, material: MaterialId): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
    });
  };
  /** A line `d` metres from the middle; `d` may follow the edge. */
  const line = (a: number, b: number, d: (s: number) => number, half: number): MeshData =>
    strip(paint, a, b, Math.min(STEP, b - a), 2, (s, out) => {
      out[0] = d(s) - half;
      out[1] = d(s) + half;
    });
  for (let s = from; s < to; s += 160) {
    const end = Math.min(to, s + 160);
    add(
      strip(road, s, end, STEP, 5, (at, out) => {
        const half = wide(course, at) + 0.35;
        for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
      }),
      asphalt,
    );
    const lines = [-1, 1].map((side) =>
      line(s, end, (at) => side * (wide(course, at) - 0.55), 0.08),
    );
    for (let at = s; at + 6 <= end; at += 15) lines.push(line(at, at + 6, () => 0, 0.075));
    add(merge(lines), white);
  }
}
