import type { Engine, MaterialId, Rgb } from "@vektor/engine";
import { Cover } from "@vektor/longshadow-wasm";
import { SURFACES } from "../surfaces";
import { GROUND } from "./ground";

/** By `Cover`: the layer, a tint, and how large it is laid compared with its true size. */
const COVERS: Readonly<Record<keyof typeof Cover, readonly [string, Rgb, number?]>> = {
  meadow: ["turf", [1, 1, 1]],
  forest: ["leaves", [0.62, 0.78, 0.72]],
  rock: ["limestone", [0.86, 0.86, 0.87], 1.5],
  sand: ["beach", [1, 1, 1]],
  burnt: ["redearth", [1, 1, 1]],
  frost: ["rimegrass", [1, 1, 1]],
  path: ["trodden", [1, 1, 1]],
  snow: ["snow", [1, 1, 1]],
  chalk: ["chalk", [1, 1, 1], 1.5],
  shingle: ["gravel", [1.05, 1.02, 0.98]],
  scree: ["gravel", [1, 0.96, 0.88], 3],
  redRock: ["limestone", [0.92, 0.42, 0.25], 1.5],
  alp: ["turf", [1.5, 1.12, 1.15]],
  marsh: ["turf", [0.6, 0.72, 0.6]],
};

/** One material per `Cover`, in its order. */
export function groundMaterials(engine: Engine): MaterialId[] {
  return Object.entries(Cover)
    .toSorted(([, a], [, b]) => a - b)
    .map(([name]) => {
      const [layer, baseColor, size = 1] = COVERS[name as keyof typeof Cover];
      return engine.addMaterial({
        baseColor,
        roughness: 1,
        layer: SURFACES[layer]!,
        tiling: 1 / (GROUND.layers[layer]! * size),
      });
    });
}
