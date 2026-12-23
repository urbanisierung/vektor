/** All landmarks that have a model. */
import type { Model } from "./kit/model";
import { brooklynBridge } from "./brooklyn-bridge";
import { chrysler } from "./chrysler";
import { stPatricks } from "./st-patricks";
import { timesSquare } from "./times-square";
import { throgsNeck, triborough, whitestone } from "./deco-bridges";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import { georgeWashingtonBridge } from "./george-washington-bridge";
import { grandCentral } from "./grand-central";
import { liberty } from "./liberty";
import { madisonSquareGarden } from "./madison-square-garden";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { guggenheimMuseum, metMuseum, naturalHistoryMuseum } from "./museums";
import { rockefeller } from "./rockefeller";
import { unitedNations } from "./united-nations";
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
  timesSquare,
  grandCentral,
  unitedNations,
  stPatricks,
  metMuseum,
  guggenheimMuseum,
  naturalHistoryMuseum,
  madisonSquareGarden,
];
