/** Lacy foam as geometry: small flat flakes, dense in the middle of a unit strip (x 0..1, z -0.5..0.5). */
import type { MeshData } from "@vektor/engine";

export const seeded = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Share of the flakes that each stage of age still has. */
export const DENSITY = [1, 0.72, 0.5, 0.33, 0.2, 0.1] as const;
export const STAGES = DENSITY.length;

/**
 * The flakes of one stage are some of those of the stage before, so that a strip only loses flakes as it ages.
 * `size`: of a flake along and across, in units of the strip.
 */
export function flecks(
  seed: number,
  count: number,
  stage: number,
  size: readonly [number, number],
): MeshData {
  const random = seeded(seed);
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const rank = random();
    const x = random();
    // Two bright edges and churn between them.
    const edge = random() < 0.4;
    const z = edge
      ? (random() < 0.5 ? -1 : 1) * (0.3 + (random() - 0.5) * 0.14)
      : (random() - random()) * 0.5;
    const big = 0.45 + random() ** 3 * 1.9;
    const turn = random() * Math.PI * 2;
    const corners = [0, 1, 2, 3, 4].map((k) => {
      const a = turn + (k / 5) * Math.PI * 2;
      const r = big * (0.35 + 0.65 * random());
      return [x + Math.cos(a) * r * size[0], z + Math.sin(a) * r * size[1]] as const;
    });
    if (rank >= DENSITY[stage]!) continue;
    const at = vertices.length / 8;
    for (const [px, pz] of corners) vertices.push(px, 0, pz, 0, 1, 0, px, pz);
    // Counter-clockwise seen from above.
    for (let k = 1; k < 4; k++) indices.push(at, at + k + 1, at + k);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
