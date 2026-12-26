/** Raised blocks behind the kerbs, a metre long each, with worn yellow paint. */
import { extrude } from "@vektor/racing";
import type { Stage } from "../part";
import { SURFACES } from "../surfaces";
import { KERB, sidesOf } from "./lay";
import { GROUND } from "./surfaces";

const [WIDE, HIGH] = [0.34, 0.055];

export function createHumps(
  { engine, road }: Stage,
  places: readonly { from: number; to: number; side: "left" | "right" }[],
): void {
  const sides = sidesOf(road);
  const profile = Array.from({ length: 9 }, (_, i): [number, number] => {
    const t = i / 8;
    return [(t - 0.5) * WIDE, HIGH * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) - 0.012];
  });
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const { from, to, side } of places) {
    const right = side === "right";
    for (let s = from; s + 0.96 <= to; s += 1) {
      const along = (at: number): number =>
        (right ? 1 : -1) * (sides.value(at, right, "width") + KERB + 0.12 + WIDE / 2);
      const block = extrude(road, s, s + 0.96, 0.96, along, profile);
      const first = vertices.length / 8;
      vertices.push(...block.vertices);
      for (const i of block.indices) indices.push(first + i);
      // Its two ends: fans over the profile's points.
      const faces = profile.length - 1;
      for (const row of [0, 1]) {
        const point = (k: number): number[] => {
          const o = (row * faces * 2 + (k < faces ? k * 2 : faces * 2 - 1)) * 8;
          return [...block.vertices.subarray(o, o + 3)];
        };
        const a = road.at([s, 0, s + 1, 0]);
        const [x, z] = [a[8]! - a[0]!, a[10]! - a[2]!];
        const l = Math.hypot(x, z) * (row ? 1 : -1);
        const start = vertices.length / 8;
        for (let k = 0; k <= faces; k++) vertices.push(...point(k), x / l, 0, z / l, 0, 0);
        for (let k = 1; k < faces; k++)
          indices.push(start, start + (row ? k + 1 : k), start + (row ? k : k + 1));
      }
    }
  }
  const once = engine.createTransforms(1);
  once.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  engine.addBatch({
    mesh: engine.addMesh({
      vertices: new Float32Array(vertices),
      indices: new Uint32Array(indices),
    }),
    material: engine.addMaterial({
      baseColor: [1.5, 0.92, 0.12],
      roughness: 0.8,
      layer: SURFACES["concrete"]!,
      tiling: 1 / GROUND.layers["concrete"]!,
      porosity: 0.5,
    }),
    transforms: once,
    instances: new Uint32Array([0]),
    castsShadow: false,
  });
}
