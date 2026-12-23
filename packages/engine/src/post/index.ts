import type { EngineContext, Feature } from "../api";
import { createBloom } from "./bloom";
import { createGrade } from "./grade";
import { createTaa } from "./taa";

/** In order: each pass reads what the one before wrote, also when resizing. */
export function createPost(ctx: EngineContext): Feature[] {
  const taa = createTaa(ctx);
  const bloom = createBloom(ctx, taa.colors);
  return [taa.feature, bloom.feature, createGrade(ctx, taa.colors, bloom)];
}
