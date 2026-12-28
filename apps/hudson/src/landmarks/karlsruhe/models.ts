/** All landmarks of Karlsruhe and around it that have a model. */
import type { Model } from "../kit/model";
import { COUNTRY } from "./country";
import { TOWN } from "./town";

export const MODELS: readonly Model[] = [...TOWN, ...COUNTRY];
