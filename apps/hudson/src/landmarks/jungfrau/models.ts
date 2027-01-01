/** All landmarks of the Jungfrau region that have a model. */
import type { Model } from "../kit/model";
import { LAKES } from "./lakes";
import { PEAKS } from "./peaks";
import { RAILWAY } from "./railway";
import { VALLEY } from "./valley";

export const MODELS: readonly Model[] = [...PEAKS, ...VALLEY, ...RAILWAY, ...LAKES];
