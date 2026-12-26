/** The whole sea bed with every island that has risen from it: heights, cover and grass of the engine's terrain. */
import { hills, smooth } from "./noise";
import {
  BED,
  between,
  Ground,
  homeland,
  island,
  type Land,
  PATCH,
  SIDE,
  SITES,
  SPACING,
} from "./sites";

export const FROM = (-(SIDE - 1) * SPACING) / 2;
const HALF = ((PATCH - 1) / 2) * SPACING;

export interface Sea {
  readonly heights: Float32Array<ArrayBuffer>;
  readonly cover: Uint8Array<ArrayBuffer>;
  readonly grass: Uint8Array<ArrayBuffer>;
  readonly home: Land;
  land(site: number): Land;
  /** Puts an island's ground at a share of its height, 0 to 1. Its box: x0, z0, x1, z1. */
  raise(site: number, share: number): readonly [number, number, number, number];
  height(x: number, z: number): number;
}

const bed = (i: number, j: number): number =>
  BED - 1 + 1.6 * hills(i / 21, j / 21, 77) + 0.5 * hills(i / 6, j / 6, 78);

export function createSea(): Sea {
  const heights = new Float32Array(SIDE * SIDE);
  const cover = new Uint8Array(SIDE * SIDE).fill(Ground.sand);
  const grass = new Uint8Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) heights[j * SIDE + i] = bed(i, j);
  const lands = new Map<number, Land>();
  // The patches of neighbours overlap where they are only sea bed: the higher ground has the say.
  const owner = new Uint8Array(SIDE * SIDE);
  const claims = new Float32Array(SIDE * SIDE).fill(BED);
  const stamp = (
    land: Land,
    me: number,
    share: number,
  ): readonly [number, number, number, number] => {
    const i0 = (land.x - HALF - FROM) / SPACING;
    const j0 = (land.z - HALF - FROM) / SPACING;
    for (let j = 0; j < PATCH; j++) {
      for (let i = 0; i < PATCH; i++) {
        const k = j * PATCH + i;
        const at = (j0 + j) * SIDE + i0 + i;
        const under = bed(i0 + i, j0 + j);
        const wanted = land.heights[k]!;
        if (owner[at] !== me) {
          if (wanted <= claims[at]!) continue;
          owner[at] = me;
          claims[at] = wanted;
        }
        // The whole block comes up at once, its rim blends into the bed.
        const mine = smooth(BED, BED + 4, wanted);
        heights[at] = under + (wanted - (1 - share) * 52 * mine - under) * mine;
        if (heights[at]! < under) heights[at] = under;
        cover[at] = share > 0 ? land.cover[k]! : Ground.sand;
        grass[at] = share >= 1 ? land.grass[k]! : 0;
      }
    }
    return [land.x - HALF, land.z - HALF, land.x + HALF, land.z + HALF];
  };
  const home = homeland();
  stamp(home, 1, 1);
  const land = (site: number): Land => {
    let made = lands.get(site);
    if (!made) lands.set(site, (made = island(site)));
    return made;
  };
  return {
    heights,
    cover,
    grass,
    home,
    land,
    raise: (site, share) => stamp(land(site), site + 2, share),
    height: (x, z) => {
      const [u, v] = [(x - FROM) / SPACING, (z - FROM) / SPACING];
      return u < 0 || v < 0 || u > SIDE - 1 || v > SIDE - 1 ? BED : between(heights, SIDE, u, v);
    },
  };
}

export const siteCount = SITES.length;
