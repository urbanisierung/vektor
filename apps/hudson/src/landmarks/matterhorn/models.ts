/** All landmarks round the Matterhorn that have a model. */
import type { Model } from "../kit/model";
import { PEAKS } from "./peaks";
import { PLACES } from "./places";

export const MODELS: readonly Model[] = [...PEAKS, ...PLACES];
