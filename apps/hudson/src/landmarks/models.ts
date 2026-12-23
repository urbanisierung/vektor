/** All landmarks that have a model. */
import type { Model } from "./kit/model";
import { brooklynBridge } from "./brooklyn-bridge";
import { chrysler } from "./chrysler";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import { liberty } from "./liberty";
import { rockefeller } from "./rockefeller";
import { woolworth } from "./woolworth";

export const MODELS: readonly Model[] = [
  brooklynBridge,
  liberty,
  empireState,
  chrysler,
  flatiron,
  rockefeller,
  woolworth,
];
