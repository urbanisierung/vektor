/** All landmarks that have a model. */
import type { Model } from "./kit/model";
import { bayonne } from "./bayonne-bridge";
import { brooklynBridge } from "./brooklyn-bridge";
import { goethals, kosciuszko } from "./cable-stayed";
import { chrysler } from "./chrysler";
import { throgsNeck, triborough, whitestone } from "./deco-bridges";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import { georgeWashingtonBridge } from "./george-washington-bridge";
import { hellGate } from "./hell-gate";
import { henryHudson } from "./henry-hudson";
import { hudsonYardsEdge, vessel } from "./hudson-yards";
import { liberty } from "./liberty";
import { triboroughLift, wittpenn } from "./lift-bridges";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { memorial } from "./memorial";
import { newarkBay } from "./newark-bay-bridge";
import { oneWorldTrade } from "./one-world-trade";
import { pulaskiSkyway } from "./pulaski-skyway";
import { queensboro } from "./queensboro";
import { rockefeller } from "./rockefeller";
import { rooseveltTram } from "./roosevelt-tram";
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
  queensboro,
  hellGate,
  bayonne,
  triboroughLift(),
  goethals(),
  kosciuszko(),
  henryHudson,
  newarkBay,
  pulaskiSkyway,
  wittpenn(),
  rooseveltTram,
];
