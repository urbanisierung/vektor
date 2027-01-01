/** The landmarks around the bay, for the worker and the tests. */
import type { Model } from "../kit/model";
import { BAY } from "./bay";
import { mont } from "./mont";

export const MODELS: readonly Model[] = [mont, ...BAY];
