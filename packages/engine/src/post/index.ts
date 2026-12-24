import type { Camera, EngineContext, Feature, Lens } from "../api";
import { createBloom } from "./bloom";
import { createGrade } from "./grade";
import { createLens } from "./lens";
import { createTaa } from "./taa";

/** In order: each pass reads what the one before wrote, also when resizing. */
export function createPost(ctx: EngineContext, lens: Lens, camera: Camera): Feature[] {
  const taa = createTaa(ctx, lens);
  const focus = createLens(ctx, lens, camera, taa.colors);
  const bloom = createBloom(ctx, focus.input);
  return [taa.feature, focus.feature, bloom.feature, createGrade(ctx, lens, focus.input, bloom)];
}
