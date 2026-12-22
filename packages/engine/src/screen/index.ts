import type { EngineContext, Feature } from "../api";
import { createFog } from "./fog";

/** Ambient occlusion, reflections and volumetric fog. Owner: ws/post. */
export function createScreenSpace(ctx: EngineContext): Feature[] {
  return ctx.quality.volumetrics ? [createFog(ctx)] : [];
}
