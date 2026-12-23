/** All landmarks that have a model. */
import { brooklynBridge } from "./brooklyn-bridge";
import { chrysler } from "./chrysler";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import type { Model } from "./kit/model";

export const MODELS: readonly Model[] = [brooklynBridge, empireState, chrysler, flatiron];
