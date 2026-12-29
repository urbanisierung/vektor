/** All landmarks of Rome that have a model. */
import type { Model } from "../kit/model";
import { COAST } from "./coast";
import { CITY } from "./rome";

export const MODELS: readonly Model[] = [...CITY, ...COAST];
