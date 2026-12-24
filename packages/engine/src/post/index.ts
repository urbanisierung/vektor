import type { Camera, EngineContext, Feature, Lens } from "../api";
import { createBloom } from "./bloom";
import { createGrade } from "./grade";
import { createTaa } from "./taa";

/** In order: each pass reads what the one before wrote, also when resizing. */
export function createPost(ctx: EngineContext, _lens: Lens, _camera: Camera): Feature[] {
  const taa = createTaa(ctx);
  const bloom = createBloom(ctx, taa.colors);
  return [taa.feature, bloom.feature, createGrade(ctx, taa.colors, bloom)];
}
