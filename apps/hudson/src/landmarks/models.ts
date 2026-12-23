/** All landmarks that have a model. */
import type { Model } from "./kit/model";
import { brooklynBridge } from "./brooklyn-bridge";
import { chrysler } from "./chrysler";
import { throgsNeck, triborough, whitestone } from "./deco-bridges";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import { georgeWashingtonBridge } from "./george-washington-bridge";
import { hudsonYardsEdge, vessel } from "./hudson-yards";
import { liberty } from "./liberty";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { memorial } from "./memorial";
import { oneWorldTrade } from "./one-world-trade";
import { rockefeller } from "./rockefeller";
import { supertalls } from "./supertalls";
import { verrazzanoBridge } from "./verrazzano-bridge";
import { williamsburgBridge } from "./williamsburg-bridge";
import { woolworth } from "./woolworth";

export const MODELS: readonly Model[] = [
  brooklynBridge,
  liberty,
  empireState,
  chrysler,
  flatiron,
  rockefeller,
  woolworth,
  manhattanBridge,
  manhattanArch,
  williamsburgBridge,
  verrazzanoBridge,
  georgeWashingtonBridge,
  throgsNeck,
  whitestone,
  triborough,
  oneWorldTrade,
  memorial,
  hudsonYardsEdge,
  vessel,
  ...supertalls,
];
