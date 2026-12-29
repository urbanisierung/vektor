/** All landmarks of Mont Blanc that have a model. */
import type { Model } from "../kit/model";
import { midi } from "./midi";
import { NEEDLES } from "./needles";
import { PLACES } from "./places";

export const MODELS: readonly Model[] = [midi, ...NEEDLES, ...PLACES];
