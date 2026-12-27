import { HALF, LAND_SIDE, type Land } from "@vektor/newyork/tile";

/** Metres over the sea at a place, as the picture has the land. */
export const heightOf = (land: Land, x: number, z: number): number => {
  const spacing = (2 * HALF) / (LAND_SIDE - 1);
  const [u, v] = [(x + HALF) / spacing, (z + HALF) / spacing];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const h = (di: number, dj: number): number =>
    Math.max(1, land.heights[(j + dj) * LAND_SIDE + i + di]!);
  // Two triangles, as the picture has them.
  return a > b
    ? h(0, 0) + (h(1, 0) - h(0, 0)) * a + (h(1, 1) - h(1, 0)) * b
    : h(0, 0) + (h(0, 1) - h(0, 0)) * b + (h(1, 1) - h(0, 1)) * a;
};
