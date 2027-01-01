/** All landmarks of Cologne that have a model. */
import type { Model } from "../kit/model";
import { BRIDGES } from "./bridges";
import { CATHEDRAL } from "./cathedral";
import { TOWN } from "./town";

export const MODELS: readonly Model[] = [CATHEDRAL, ...BRIDGES, ...TOWN];
