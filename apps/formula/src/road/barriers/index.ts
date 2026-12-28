/** Barriers and marker boards beside the road: guard rails, tyre walls, the concrete wall with its fence. */
import { isLean, type Material, type MaterialId, type Transforms } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import type { Stage } from "../../part";
import { SURFACES } from "../../surfaces";
import { GROUND } from "../surfaces";
import { buildBarriers, type Look } from "./build";
import type { BarrierPlaces } from "./places";

export type { BarrierPlaces, BarrierSide, Side, Span } from "./places";

const materials = (): Record<Look, Material> => ({
  steel: { baseColor: [0.3, 0.32, 0.335], roughness: 0.64, metallic: 0.6 },
  steelDull: { baseColor: [0.23, 0.245, 0.255], roughness: 0.7, metallic: 0.55 },
  bolt: { baseColor: [0.07, 0.07, 0.075], roughness: 0.45, metallic: 0.8 },
  concrete: {
    baseColor: [1.25, 1.22, 1.15],
    roughness: 1,
    layer: SURFACES["concrete"]!,
    tiling: 1 / GROUND.layers["concrete"]!,
    porosity: 0.6,
  },
  limewash: {
    baseColor: [2.9, 2.88, 2.8],
    roughness: 1,
    layer: SURFACES["concrete"]!,
    tiling: 1 / GROUND.layers["concrete"]!,
    porosity: 0.3,
  },
  hole: { baseColor: [0.012, 0.011, 0.01], roughness: 1 },
  rubber: { baseColor: [0.03, 0.03, 0.032], roughness: 0.6, porosity: 0.1 },
  tyre: { baseColor: [0.02, 0.02, 0.021], roughness: 0.72 },
  petrol: { baseColor: [0.01, 0.13, 0.16], roughness: 0.55 },
  sand: { baseColor: [0.62, 0.5, 0.32], roughness: 0.6 },
  gate: { baseColor: [0.72, 0.075, 0.008], roughness: 0.45 },
  cable: { baseColor: [0.3, 0.31, 0.32], roughness: 0.45, metallic: 0.8, lines: true },
  wire: { baseColor: [0.24, 0.25, 0.26], roughness: 0.5, metallic: 0.7, lines: true },
  white: { baseColor: [0.76, 0.76, 0.73], roughness: 0.5 },
  black: { baseColor: [0.012, 0.012, 0.014], roughness: 0.5 },
});

export async function createBarriers(
  { engine, road }: Stage,
  places: BarrierPlaces,
): Promise<void> {
  const looks = materials();
  const made = new Map<Look, MaterialId>();
  const material = (look: Look): MaterialId => {
    let id = made.get(look);
    if (id === undefined) made.set(look, (id = engine.addMaterial(looks[look])));
    return id;
  };
  const transforms = new Map<Float32Array, [Transforms, Uint32Array<ArrayBuffer>]>();
  const once = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  for (const piece of buildBarriers(road, places, isLean(engine.context.quality.tier))) {
    await breathe();
    const matrices = piece.matrices ?? once;
    let entry = transforms.get(matrices);
    if (!entry) {
      const count = matrices.length / 16;
      const all = engine.createTransforms(count);
      all.write(matrices);
      entry = [all, Uint32Array.from({ length: count }, (_, i) => i)];
      transforms.set(matrices, entry);
    }
    engine.addBatch({
      mesh: engine.addMesh(piece.mesh),
      material: material(piece.look),
      transforms: entry[0],
      instances: entry[1],
      castsShadow: piece.shadow,
      ...(piece.near && { near: piece.near }),
      ...(piece.far && { far: piece.far }),
    });
  }
}
