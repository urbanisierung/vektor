/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["asphalt"]!`.
 */
import { type Engine, isLean } from "@vektor/engine";
import { indexLayers, loadLayers, SIZE, type SurfaceSet } from "@vektor/shell/surfaces";
import { CAR_SURFACES } from "./cars/surfaces";
import type { Look } from "./circuits/circuit";
import { CITY_SURFACES } from "./land/city";
import { HOUSES } from "./land/houses/surfaces";
import { LAND, SANDY, TREES, WALLED } from "./land/surfaces";
import { RIVIERA_SURFACES } from "./land/riviera";
import { GROUND } from "./road/surfaces";
import { VENUE } from "./venue/surfaces";

export const SETS: readonly SurfaceSet[] = [GROUND, LAND, TREES, HOUSES, CAR_SURFACES, VENUE];

/** Index of each layer, for `Material.layer`. */
export const SURFACES = indexLayers(SETS);

/** Half the pixels on `low` and phones. `?texels=128` for quick stills. */
export const loadSurfaces = (engine: Engine, wanted = 0, { sand, city }: Look = {}) =>
  loadLayers(
    engine,
    SETS.map((set) => {
      const riviera = city === "riviera";
      if (set === LAND) return sand ? SANDY : riviera ? WALLED : set;
      if (set === HOUSES && city) return riviera ? RIVIERA_SURFACES : CITY_SURFACES;
      return set;
    }),
    wanted || (isLean(engine.context.quality.tier) ? SIZE / 2 : SIZE),
  );
