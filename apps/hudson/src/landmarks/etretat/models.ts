/** The landmarks between the Seine's mouth and Fécamp, for the worker and the tests. */
import type { Model } from "../kit/model";
import { BRIDGES } from "./bridges";
import { COAST } from "./coast";
import { TOWNS } from "./towns";

export const MODELS: readonly Model[] = [...COAST, ...BRIDGES, ...TOWNS];
