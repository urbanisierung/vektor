import type { MaterialTextures, Tier } from "@vektor/engine";
import { createSurfaceTextures } from "@vektor/shell";
import ground from "./ground.wgsl?raw";
import plants from "./plants/plants.wgsl?raw";
import dispatch from "./surfaces.wgsl?raw";

/** Layers of the surface textures: ground 0..9, plants from 10 as numbered in plants.wgsl. */
export const Layer = {
  turf: 0,
  forestFloor: 1,
  limestone: 2,
  sand: 3,
  redEarth: 4,
  frostGrass: 5,
  path: 6,
  snow: 7,
  chalk: 8,
  gravel: 9,
  leavesA: 10,
  leavesB: 11,
  beechBark: 12,
  pineBark: 13,
  impostor0: 14,
  impostor1: 15,
  impostor2: 16,
  impostor3: 17,
  impostor4: 18,
} as const;

/** Metres one repeat covers, by layer. A leaf card's cell is half a repeat; bark is 1 m. */
export const SIZES: readonly number[] = [2, 2, 4, 2, 3, 2, 2, 3, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1];

/** The `paint` that `createSurfaceTextures` runs. */
export const surfacePaint = `${ground}\n${plants}\n${dispatch}`;

export function createSurfaces(device: GPUDevice, tier: Tier): MaterialTextures {
  const size = tier === "high" || tier === "ultra" ? 1024 : 512;
  return createSurfaceTextures(device, surfacePaint, SIZES, size);
}
