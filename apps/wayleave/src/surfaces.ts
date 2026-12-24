/**
 * The one array of surface textures: the engine has room for one, so every part of the picture lists its layers here and asks for them by
 * name: `layer: SURFACES["cv-brick"]!`.
 */
import { isLean, type Engine } from "@vektor/engine";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import { CIVIC } from "./civic/kit/surfaces";

const SETS: readonly SurfaceSet[] = [CIVIC];

export const SURFACES = indexLayers(SETS);

/** 3 MB a layer, on phones and `low` a quarter of it. */
export const loadSurfaces = (engine: Engine): Promise<unknown> =>
  loadLayers(engine, SETS, isLean(engine.context.quality.tier) ? 256 : 512);
