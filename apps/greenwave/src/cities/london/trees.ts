/** Bare plane trees along the Mall and the river, as London has them in November: trunks that fork, twigs as thin lines. Grown by a rule, three kinds. */
import { Mesher, type V3 } from "@vektor/shell";
import { placeAt } from "../../course/course";
import type { Stage } from "../../part";
import { wide } from "../../street/along";

/** From where to where trees stand, which sides, metres behind the wall. */
const ROWS = [
  [12, 640, [-1, 1], 2.6],
  [650, 700, [1], 3],
  [2080, 2240, [-1], 2.8],
  [8680, 9880, [-1, 1], 2.3],
] as const;
const EVERY = 13;
const KINDS = 3;

const random = (seed: number): number => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One tree: its wood, and its twigs for a material with `lines`. */
function grow(kind: number): readonly [Mesher, Mesher] {
  const [wood, twigs] = [new Mesher(), new Mesher()];
  let drawn = kind * 1000;
  const next = (a: number, b: number): number => a + (b - a) * random(drawn++);
  const branch = (from: V3, way: V3, long: number, thick: number, depth: number): void => {
    const [dx, dy, dz] = way;
    const mid: V3 = [
      from[0] + dx * long * 0.5 + next(-0.06, 0.06) * long,
      from[1] + dy * long * 0.5,
      from[2] + dz * long * 0.5 + next(-0.06, 0.06) * long,
    ];
    // Branches bend up towards the light.
    const to: V3 = [
      from[0] + dx * long,
      from[1] + dy * long + long * 0.08,
      from[2] + dz * long,
    ];
    if (depth >= 3) {
      twigs.pipe([from, mid, to], depth === 3 ? 0.022 : 0.011, 3);
    } else wood.pipe([from, mid, to], thick, depth === 0 ? 9 : 5);
    if (depth === 5) return;
    const forks = depth === 0 ? 4 : 3;
    const turn = next(0, 6.28);
    for (let i = 0; i < forks; i++) {
      const a = turn + (i / forks) * Math.PI * 2 + next(-0.4, 0.4);
      const open = next(0.45, 0.8) * (depth === 0 ? 0.85 : 1);
      const side: V3 = [Math.cos(a), 0, Math.sin(a)];
      const raw: V3 = [
        dx * Math.cos(open) + side[0] * Math.sin(open),
        dy * Math.cos(open) + 0.12,
        dz * Math.cos(open) + side[2] * Math.sin(open),
      ];
      const size = Math.hypot(...raw);
      const begin: V3 = i === 0 ? to : [mid[0] + (to[0] - mid[0]) * next(0.3, 1), mid[1] + (to[1] - mid[1]) * next(0.3, 1), mid[2] + (to[2] - mid[2]) * next(0.3, 1)];
      branch(depth < 3 ? to : begin, [raw[0] / size, raw[1] / size, raw[2] / size], long * next(0.58, 0.76), thick * 0.55, depth + 1);
    }
  };
  branch([0, -0.3, 0], [next(-0.05, 0.05), 1, next(-0.05, 0.05)], 4.6, 0.3, 0);
  return [wood, twigs];
}

export function createTrees({ engine, course }: Stage): void {
  const spots: number[][] = Array.from({ length: KINDS }, () => []);
  for (const [from, to, sides, out] of ROWS)
    for (let s = from; s < Math.min(to, course.length - 5); s += EVERY)
      for (const side of sides) {
        const crossing = course.signals.some((q) => Math.abs(q.s - s) < 14);
        if (crossing || course.points[Math.round(s / 4)]?.deck) continue;
        const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
        const far = (wide(course, s) + out) * side;
        const seed = s * 2 + side;
        const turn = random(seed) * 6.28;
        const tall = 1.05 + random(seed + 0.5) * 0.35;
        const [c, n] = [Math.cos(turn) * tall, Math.sin(turn) * tall];
        const at: V3 = [x - Math.cos(way) * far, y, z + Math.sin(way) * far];
        spots[Math.floor(random(seed + 0.7) * KINDS)]!.push(c, 0, -n, 0, 0, tall, 0, 0, n, 0, c, 0, ...at, 1);
      }
  const bark = engine.addMaterial({ baseColor: [0.115, 0.1, 0.078], roughness: 0.9 });
  spots.forEach((matrices, kind) => {
    const count = matrices.length / 16;
    if (!count) return;
    const transforms = engine.createTransforms(count);
    transforms.write(Float32Array.from(matrices));
    const instances = Uint32Array.from({ length: count }, (_, i) => i);
    for (const mesh of grow(kind))
      engine.addBatch({ mesh: engine.addMesh(mesh.build(50)), material: bark, transforms, instances, castsShadow: false });
  });
}
