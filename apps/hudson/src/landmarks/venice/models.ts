/** All landmarks of Venice that have a model. */
import type { Model } from "../kit/model";
import { CITY } from "./city";
import { LAGOON } from "./lagoon";
import { MARCO } from "./marco";

export const MODELS: readonly Model[] = [...MARCO, ...CITY, ...LAGOON];
