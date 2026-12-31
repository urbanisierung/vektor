import type { EngineContext, Feature, Lens } from "../api";
import { createFog } from "./fog";
import { createHiZ } from "./hiz";
import { createOcclusion } from "./occlusion";
import { createReflections } from "./reflections";

/** Ambient occlusion, reflections and volumetric fog, in the order they run. */
export function createScreenSpace(
  ctx: EngineContext,
  lens: Lens,
  stadium: () => boolean,
): Feature[] {
  const { ao, reflections, volumetrics } = ctx.quality;
  const features: Feature[] = [];
  const hiz = reflections ? createHiZ(ctx) : undefined;
  if (hiz) features.push(hiz.feature);
  if (ao) features.push(createOcclusion(ctx));
  if (hiz) features.push(createReflections(ctx, hiz));
  if (volumetrics) features.push(createFog(ctx, lens, stadium));
  return features;
}
