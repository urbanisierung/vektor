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
import { triboroughLift, wittpenn } from "./lift-bridges";
import { liberty } from "./liberty";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { queensboro } from "./queensboro";
import { newarkBay } from "./newark-bay-bridge";
import { pulaskiSkyway } from "./pulaski-skyway";
import { rockefeller } from "./rockefeller";
import { rooseveltTram } from "./roosevelt-tram";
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
