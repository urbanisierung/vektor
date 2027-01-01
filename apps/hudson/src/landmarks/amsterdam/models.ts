/** All landmarks of Amsterdam and Holland around it that have a model. */
import type { Model } from "../kit/model";
import { CITY } from "./city";
import { MILLS } from "./mills";

export const MODELS: readonly Model[] = [...CITY, ...MILLS];
