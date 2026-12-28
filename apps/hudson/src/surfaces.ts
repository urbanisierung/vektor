/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["kite-skin"]!`.
 */
import { isLean, type Engine, type MaterialTextures } from "@vektor/engine";
import { indexLayers, loadLayers, SIZE, type SurfaceSet } from "@vektor/shell/surfaces";
import { COCKPIT } from "./aircraft/cockpit/surfaces";
import { AIRCRAFT } from "./aircraft/surfaces";
import { HERE } from "./places";
import { LANDMARKS } from "./landmarks/kit/surfaces";

export { SIZE, surfaceJobs, type SurfaceSet } from "@vektor/shell/surfaces";

const SETS: readonly SurfaceSet[] = [AIRCRAFT, COCKPIT, LANDMARKS];

/** Index of each layer, for `Material.layer`. */
export const SURFACES = indexLayers(SETS);
/** With those a game adds, in the order it gives them to `loadSurfaces`. */
export const layersWith = (more: readonly SurfaceSet[]): Readonly<Record<string, number>> =>
  indexLayers([...SETS, ...more]);

/** The last layer is rock, which only the mountains need: elsewhere a phone saves its 3 MB. */
const here = (): readonly SurfaceSet[] => {
  if (HERE.peaks) return SETS;
  const { "lm-dolomite": _, ...layers } = LANDMARKS.layers;
  return [...SETS.slice(0, -1), { ...LANDMARKS, layers }];
};

/** On `low` and phones half the pixels: a layer takes 3 MB instead of 11. */
export const loadSurfaces = (
  engine: Engine,
  more: readonly SurfaceSet[] = [],
): Promise<MaterialTextures> =>
  loadLayers(
    engine,
    [...(more.length > 0 ? SETS : here()), ...more],
    isLean(engine.context.quality.tier) ? SIZE / 2 : SIZE,
  );
