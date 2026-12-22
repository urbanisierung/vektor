import type { EngineContext, Feature } from "../api";
import { createHiZ } from "./hiz";
import { createOcclusion } from "./occlusion";
import { createReflections } from "./reflections";

/** Ambient occlusion and reflections, in the order they run. */
export function createScreenSpace(ctx: EngineContext): Feature[] {
  const { ao, reflections } = ctx.quality;
  const features: Feature[] = [];
  const hiz = reflections ? createHiZ(ctx) : undefined;
  if (hiz) features.push(hiz.feature);
  if (ao) features.push(createOcclusion(ctx));
  if (hiz) features.push(createReflections(ctx, hiz));
  return features;
}
