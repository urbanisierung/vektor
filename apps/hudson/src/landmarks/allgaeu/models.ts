/** All landmarks of the Allgäu Alps that have a model. */
import type { Model } from "../kit/model";
import { CASTLES } from "./castles";
import { HEIGHTS } from "./heights";
import { neuschwanstein } from "./neuschwanstein";

export const MODELS: readonly Model[] = [neuschwanstein, ...CASTLES, ...HEIGHTS];
