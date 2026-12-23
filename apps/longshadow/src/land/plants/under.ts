/** Where ferns, bushes, fallen branches and stones are: only in the picture, spread by rule. */
import { Cover, PLANT_STRIDE, PlantKind } from "@vektor/longshadow-wasm";

export const Under = { fern: 0, bush: 1, branch: 2, stone: 3 } as const;

export interface Spot {
  kind: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

interface Land {
  side: number;
  spacing: number;
  heights: Float32Array;
  cover: Uint8Array;
  plants: Float32Array;
}

/** 0..1, the same for the same numbers. */
function luck(i: number, salt: number): number {
  let h = Math.imul(i ^ (salt * 0x9e3779b9), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

/** Height of the drawn triangles: each cell is split from its first corner to its last. */
export function groundHeight({ side, spacing, heights }: Land, x: number, z: number): number {
  const from = (-(side - 1) * spacing) / 2;
  const u = Math.min(Math.max((x - from) / spacing, 0), side - 1.001);
  const v = Math.min(Math.max((z - from) / spacing, 0), side - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [fx, fz] = [u - i, v - j];
  const h = (di: number, dj: number): number => heights[(j + dj) * side + i + di]!;
  return fx > fz
    ? h(0, 0) + fx * (h(1, 0) - h(0, 0)) + fz * (h(1, 1) - h(1, 0))
    : h(0, 0) + fz * (h(0, 1) - h(0, 0)) + fx * (h(1, 1) - h(0, 1));
}

/** Per 5 m square: how likely a group of stones lies there. */
const STONES: Partial<Record<number, number>> = {
  [Cover.rock]: 0.12,
  [Cover.scree]: 0.5,
  [Cover.shingle]: 0.3,
  [Cover.chalk]: 0.12,
  [Cover.redRock]: 0.15,
  [Cover.burnt]: 0.06,
  [Cover.alp]: 0.06,
  [Cover.meadow]: 0.01,
};
const SQUARE = 5;

export function undergrowth(land: Land): Spot[] {
  const { side, spacing, cover, plants } = land;
  const from = (-(side - 1) * spacing) / 2;
  const under = (x: number, z: number): number => {
    const i = Math.round((x - from) / spacing);
    const j = Math.round((z - from) / spacing);
    return i < 0 || j < 0 || i >= side || j >= side ? Cover.path : cover[j * side + i]!;
  };
  const spots: Spot[] = [];
  const put = (kind: number, x: number, z: number, scale: number, seed: number): void => {
    // Half sunk into a slope rather than floating over it.
    const y = groundHeight(land, x, z) - 0.03 * scale;
    spots.push({ kind, x, y, z, yaw: luck(seed, 7) * 2 * Math.PI, scale });
  };

  // Round the trees: that way it follows the woods and leaves paths, water and houses free.
  for (let t = 0; t * PLANT_STRIDE < plants.length; t++) {
    const [kind, x, , z] = plants.subarray(t * PLANT_STRIDE, (t + 1) * PLANT_STRIDE);
    if (kind !== PlantKind.beech && kind !== PlantKind.pine) continue;
    const some = kind === PlantKind.beech ? 4 : 3;
    for (let k = 0; k < some; k++) {
      const seed = t * 16 + k;
      const angle = luck(seed, 1) * 2 * Math.PI;
      const r = 1.2 + 4.3 * luck(seed, 2);
      const [px, pz] = [x! + r * Math.cos(angle), z! + r * Math.sin(angle)];
      const ground = under(px, pz);
      if (ground !== Cover.forest && ground !== Cover.meadow) continue;
      const pick = luck(seed, 3);
      const scale = 0.7 + 0.6 * luck(seed, 4);
      if (pick < 0.55) {
        // Ferns stand in company.
        put(Under.fern, px, pz, scale, seed);
        const b = luck(seed, 5) * 2 * Math.PI;
        if (pick < 0.35) put(Under.fern, px + Math.cos(b), pz + Math.sin(b), scale * 0.8, seed + 8);
      } else if (pick < 0.75) put(Under.bush, px, pz, scale, seed);
      else if (pick < 0.88) put(Under.branch, px, pz, scale, seed);
    }
  }

  const squares = Math.floor(((side - 1) * spacing) / SQUARE);
  for (let j = 0; j < squares; j++) {
    for (let i = 0; i < squares; i++) {
      const seed = j * squares + i;
      const x = from + (i + luck(seed, 11)) * SQUARE;
      const z = from + (j + luck(seed, 12)) * SQUARE;
      const chance = STONES[under(x, z)] ?? 0;
      if (luck(seed, 13) >= chance) continue;
      const size = 0.4 + 1.5 * luck(seed, 14) ** 3;
      put(Under.stone, x, z, size, seed);
      if (luck(seed, 15) < 0.5) put(Under.stone, x + 0.5 * size, z + 0.3, size * 0.5, seed + 1);
    }
  }
  return spots;
}
