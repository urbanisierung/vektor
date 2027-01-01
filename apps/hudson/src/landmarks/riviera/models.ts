/** All landmarks of the Riviera that have a model. */
import type { Model } from "../kit/model";
import { COAST } from "./coast";
import { MONACO } from "./monaco";

export const MODELS: readonly Model[] = [...MONACO, ...COAST];
