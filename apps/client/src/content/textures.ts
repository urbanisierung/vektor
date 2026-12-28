import type { MaterialTextures } from "@vektor/engine";
import { createSurfaceTextures as paintLayers } from "@vektor/shell";
import shader from "./textures.wgsl?raw";

/** Metres that one repeat covers, by layer: `Layer` in materials.ts. */
export const SIZES = [4, 8, 5, 2, 1, 0.5, 2.5, 1.25] as const;

/** Paints the surface arrays, a piece at a time: `Engine.ready` waits for them. */
export const createSurfaceTextures = (device: GPUDevice, size = 1024): MaterialTextures =>
  paintLayers(device, shader, SIZES, size);
