/** All landmarks of Cinque Terre that have a model. */
import type { Model } from "../kit/model";
import { GULF } from "./gulf";
import { VILLAGES } from "./villages";

export const MODELS: readonly Model[] = [...VILLAGES, ...GULF];
