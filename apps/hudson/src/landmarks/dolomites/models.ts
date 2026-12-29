/** All landmarks of the Dolomites that have a model. */
import type { Model } from "../kit/model";
import { HOUSES } from "./houses";
import { PEAKS } from "./peaks";

export const MODELS: readonly Model[] = [...PEAKS, ...HOUSES];
