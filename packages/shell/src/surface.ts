/** The engine's surface textures, at half the size on a phone that lost its graphics before. */
import * as surfaces from "@vektor/engine/surfaces";
import { loadsLess } from "./comeback";

export { packs } from "@vektor/engine/surfaces";

const fitting = (size: number): number => (loadsLess() ? size / 2 : size);

export const createSurfaceTextures: typeof surfaces.createSurfaceTextures = (
  device,
  paint,
  sizes,
  size = 1024,
) => surfaces.createSurfaceTextures(device, paint, sizes, fitting(size));

export const paintSurfaces: typeof surfaces.paintSurfaces = (device, sets, size = 1024, spare) =>
  surfaces.paintSurfaces(device, sets, fitting(size), spare);
