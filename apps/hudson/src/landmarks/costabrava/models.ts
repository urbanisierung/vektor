/** All landmarks of Costa Brava that have a model. */
import type { Model } from "../kit/model";
import { FORTS } from "./forts";
import { SEA } from "./sea";
import { TOWNS } from "./towns";

export const MODELS: readonly Model[] = [...SEA, ...TOWNS, ...FORTS];
