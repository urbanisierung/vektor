/** The land as one coarse grid, painted by what covers it. Plain: docs/plan/hudson/engine-ground.md replaces it. */
import type { Engine, Material, Rgb } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import { Area, COVER_SIDE, HALF, LAND_SIDE, readLand, unpack } from "@vektor/newyork";

/** In the order of `Area`. Water is dark and smooth: from above it mirrors the sky. */
const LOOKS: readonly [Rgb, number][] = [
  [[0.13, 0.125, 0.12], 0.9],
  [[0.012, 0.025, 0.032], 0.16],
  [[0.075, 0.115, 0.04], 0.95],
  [[0.035, 0.065, 0.022], 0.95],
  [[0.45, 0.38, 0.27], 0.95],
  [[0.1, 0.16, 0.06], 0.9],
  [[0.2, 0.19, 0.18], 0.9],
  [[0.17, 0.15, 0.13], 0.9],
  [[0.1, 0.11, 0.05], 0.8],
  [[0.09, 0.13, 0.055], 0.95],
  [[0.1, 0.085, 0.07], 0.95],
  [[0.22, 0.21, 0.2], 0.9],
  [[0.05, 0.3, 0.4], 0.2],
  [[0.05, 0.05, 0.055], 0.85],
];

const file = async (name: string) => unpack(await fetch(new URL(name, document.baseURI)));

export async function createGround(engine: Engine, city: City): Promise<void> {
  const [bytes, boxes] = await Promise.all([file("land.bin"), file("landmarks.bin")]);
  city.land(bytes);
  city.landmarks(boxes);
  const { heights: coarse, cover } = readLand(bytes);
  const heights = new Float32Array(COVER_SIDE * COVER_SIDE);
  for (let j = 0; j < COVER_SIDE; j++) {
    for (let i = 0; i < COVER_SIDE; i++) {
      const at = (j >> 1) * LAND_SIDE + (i >> 1);
      const across = i & 1;
      const down = (j & 1) * LAND_SIDE;
      const mean =
        (coarse[at]! + coarse[at + across]! + coarse[at + down]! + coarse[at + across + down]!) / 4;
      const here = j * COVER_SIDE + i;
      heights[here] = cover[here] === Area.water ? 0 : Math.max(mean, 0.5);
    }
  }
  engine.setTerrain({
    side: COVER_SIDE,
    spacing: 20,
    min: [-HALF, -HALF],
    heights,
    cover,
    layers: LOOKS.map(([baseColor, roughness]): Material => ({ baseColor, roughness })).map(
      (look) => engine.addMaterial(look),
    ),
  });
}
