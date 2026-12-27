/** What carries the course over the water: a wide head on a round column every 36 m, as the corridor along the shore stands there. */
import { Shape } from "@vektor/shell/shape";
import { SPACING } from "../../../course/course";
import type { Stage } from "../../../part";

const [EVERY, HIGH, GIRDER] = [36, 6, 1.5];
/** Points of the course over a pier. */
export function piersOf({ points }: Stage["course"]): number[] {
  const out: number[] = [];
  let last = -Infinity;
  points.forEach((p, i) => {
    if (!p.deck || p.y < HIGH || (i - last) * SPACING < EVERY) return;
    const below = points.some(
      (q, j) => Math.abs(i - j) > 12 && q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < q.half + 4,
    );
    if (below) return;
    out.push(i);
    last = i;
  });
  return out;
}
export function createPiers({ engine, course }: Stage): void {
  const { points } = course;
  const shape = new Shape();
  for (const i of piersOf(course)) {
    const [p, q] = [points[i]!, points[Math.min(points.length - 1, i + 1)]!];
    const yaw = Math.atan2(q.x - p.x, q.z - p.z);
    shape.place([p.x, p.y - GIRDER, p.z], yaw);
    const half = p.half - 0.6;
    const head = [
      [-half, 0],
      [-half, -0.7],
      [-1.6, -2.4],
      [1.6, -2.4],
      [half, -0.7],
      [half, 0],
    ] as const;
    for (const z of [-1.1, 1.1])
      shape.facing(
        head.map(([x, y]) => [x, y, z] as const),
        [0, 0, z],
      );
    head.slice(0, -1).forEach(([ax, ay], k) => {
      const [bx, by] = head[k + 1]!;
      shape.facing(
        [
          [ax, ay, -1.1],
          [bx, by, -1.1],
          [bx, by, 1.1],
          [ax, ay, 1.1],
        ],
        [ay - by || ax, k === 2 ? -1 : -0.6, 0],
      );
    });
    shape.lathe(
      [0, -p.y - 6, 0],
      [
        [0, 1.25],
        [p.y + 3.7, 1.25],
      ],
      14,
    );
  }
  if (shape.triangles === 0) return;
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  engine.addBatch({
    mesh: engine.addMesh(shape.build()),
    material: engine.addMaterial({ baseColor: [0.36, 0.35, 0.33], roughness: 0.9, porosity: 0.6 }),
    transforms: place,
    instances: Uint32Array.of(0),
  });
}
