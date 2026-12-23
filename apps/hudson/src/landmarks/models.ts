/** All landmarks that have a model. */
import { brooklynBridge } from "./brooklyn-bridge";
import { georgeWashingtonBridge } from "./george-washington-bridge";
import { throgsNeck, triborough, whitestone } from "./deco-bridges";
import type { Model } from "./kit/model";
import { verrazzanoBridge } from "./verrazzano-bridge";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { williamsburgBridge } from "./williamsburg-bridge";

export const MODELS: readonly Model[] = [
  brooklynBridge,
  manhattanBridge,
  manhattanArch,
  williamsburgBridge,
  verrazzanoBridge,
  georgeWashingtonBridge,
  throgsNeck,
  whitestone,
  triborough,
];
