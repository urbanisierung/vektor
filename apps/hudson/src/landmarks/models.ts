/** All landmarks that have a model. */
import type { Model } from "./kit/model";
import { airports } from "./airports";
import { citiField, yankeeStadium } from "./ballparks";
import { bayonne } from "./bayonne-bridge";
import { belvedereCastle } from "./belvedere-castle";
import { brooklynBridge } from "./brooklyn-bridge";
import { goethals, kosciuszko } from "./cable-stayed";
import { centralPark } from "./central-park";
import { chrysler } from "./chrysler";
import { cyclone, parachuteJump, wonderWheel } from "./coney-island";
import { throgsNeck, triborough, whitestone } from "./deco-bridges";
import { domino } from "./domino";
import { ellisIsland } from "./ellis-island";
import { empireState } from "./empire-state";
import { flatiron } from "./flatiron";
import { tennisCentre, unisphere } from "./flushing";
import { georgeWashingtonBridge } from "./george-washington-bridge";
import { governorsIsland } from "./governors-island";
import { grandCentral } from "./grand-central";
import { harbour } from "./harbour";
import { hellGate } from "./hell-gate";
import { henryHudson } from "./henry-hudson";
import { hudsonYardsEdge, vessel } from "./hudson-yards";
import { intrepid } from "./intrepid";
import { liberty } from "./liberty";
import { triboroughLift, wittpenn } from "./lift-bridges";
import { madisonSquareGarden } from "./madison-square-garden";
import { manhattanArch, manhattanBridge } from "./manhattan-bridge";
import { memorial } from "./memorial";
import { guggenheimMuseum, metMuseum, naturalHistoryMuseum } from "./museums";
import { newarkBay } from "./newark-bay-bridge";
import { oneWorldTrade } from "./one-world-trade";
import { pulaskiSkyway } from "./pulaski-skyway";
import { queensboro } from "./queensboro";
import { rockefeller } from "./rockefeller";
import { rooseveltTram } from "./roosevelt-tram";
import { stPatricks } from "./st-patricks";
import { supertalls } from "./supertalls";
import { timesSquare } from "./times-square";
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
  timesSquare,
  grandCentral,
  unitedNations,
  stPatricks,
  metMuseum,
  guggenheimMuseum,
  naturalHistoryMuseum,
  madisonSquareGarden,
  yankeeStadium,
  citiField,
  tennisCentre,
  unisphere,
  wonderWheel,
  cyclone,
  parachuteJump,
  ...centralPark,
  ...harbour,
  ...airports,
  ellisIsland,
  governorsIsland,
  intrepid,
  domino,
  belvedereCastle,
];
