/** All landmarks of the Middle Rhine that have a model. */
import type { Model } from "../kit/model";
import { CASTLES } from "./castles";
import { RIVER } from "./river";

export const MODELS: readonly Model[] = [...CASTLES, ...RIVER];
