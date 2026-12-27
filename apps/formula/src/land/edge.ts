/** The stone edge of a lake in a park, out of the outline of its water. */
import type { Engine, Rgb } from "@vektor/engine";
import { GROUND } from "../road/surfaces";
import { SURFACES } from "../surfaces";
import { Mesher } from "./houses/plan";
import type { Country } from "./read";

/** Metres: how high it stands over the water, how deep it reaches, how broad it is. */
export const EDGE = { over: 0.42, under: 0.7, wide: 0.75 } as const;
/** Metres from the circuit's middle up to which water has one. */
const REACH = 1700;

type P = readonly [number, number, number];
const key = ([x, , z]: P): string => `${Math.round(x * 10)},${Math.round(z * 10)}`;
/** Sides that only one triangle has: from a to b with the water on the left of someone who looks down on them, north up. */
export function outlineOf({ points, triangles }: Country["water"]): (readonly [P, P])[] {
  const at = (i: number): P => [
    points[i * 3]! / 10,
    points[i * 3 + 1]! / 10,
    points[i * 3 + 2]! / 10,
  ];
  const open = new Map<string, readonly [P, P]>();
  for (let t = 0; t < triangles.length; t += 3) {
    const corners = [0, 1, 2].map((k) => at(triangles[t + k]!));
    const [a, b, c] = corners as [P, P, P];
    const turn = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    const round = turn < 0 ? corners : corners.toReversed();
    round.forEach((p, k) => {
      const q = round[(k + 1) % 3]!;
      const back = `${key(q)} ${key(p)}`;
      if (!open.delete(back)) open.set(`${key(p)} ${key(q)}`, [p, q]);
    });
  }
  return [...open.values()];
}

export function buildEdge(water: Country["water"]): Mesher {
  const out = new Mesher();
  const { over, under, wide } = EDGE;
  const sides = outlineOf(water).filter(([a]) => Math.hypot(a[0], a[2]) < REACH);
  // Neighbours share the direction at their corner, so that no wedge stays open.
  const outward = new Map<string, [number, number]>();
  for (const [a, b] of sides) {
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    // The water lies on the left, so away from it is to the right.
    const n = [-(b[2] - a[2]) / run, (b[0] - a[0]) / run] as const;
    for (const p of [a, b]) {
      const sum = outward.get(key(p)) ?? [0, 0];
      outward.set(key(p), [sum[0] + n[0], sum[1] + n[1]]);
    }
  }
  const back = (p: P): [number, number] => {
    const [x, z] = outward.get(key(p))!;
    const long = Math.hypot(x, z) || 1;
    // Longer in a corner, but no spike.
    const grow = wide * Math.min(1.5, 2 / long);
    return [p[0] + (x / long) * grow, p[2] + (z / long) * grow];
  };
  for (const [a, b] of sides) {
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [p, q] = [back(a), back(b)];
    const away: P = [p[0] + q[0] - a[0] - b[0], 0, p[1] + q[1] - a[2] - b[2]];
    const top = a[1] + over;
    const low = a[1] - under;
    const along = (a[0] + a[2]) % 2;
    const band = (from: number, to: number): [number, number][] => [
      [along, from],
      [along + run, from],
      [along + run, to],
      [along, to],
    ];
    out.face(
      [
        [a[0], low, a[2]],
        [b[0], low, b[2]],
        [b[0], top, b[2]],
        [a[0], top, a[2]],
      ],
      band(0, over + under),
      [-away[0], 0, -away[2]],
    );
    out.face(
      [
        [a[0], top, a[2]],
        [b[0], top, b[2]],
        [q[0], top, q[1]],
        [p[0], top, p[1]],
      ],
      band(0, wide),
      [0, 1, 0],
    );
    out.face(
      [
        [p[0], low, p[1]],
        [q[0], low, q[1]],
        [q[0], top, q[1]],
        [p[0], top, p[1]],
      ],
      band(0, over + under),
      away,
    );
  }
  return out;
}

export function createEdge(engine: Engine, water: Country["water"], baseColor: Rgb): void {
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  engine.addBatch({
    mesh: engine.addMesh(buildEdge(water).build([0, 0, 0])),
    material: engine.addMaterial({
      baseColor,
      roughness: 1,
      layer: SURFACES["concrete"]!,
      tiling: 1 / GROUND.layers["concrete"]!,
      porosity: 0.6,
    }),
    transforms,
    instances: new Uint32Array([0]),
    castsShadow: false,
  });
}
