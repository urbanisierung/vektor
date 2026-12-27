/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { anzacBridge } from "./anzac-bridge";
import { saintAndrews, saintMarys } from "./churches";
import { harbourBridge } from "./harbour-bridge";
import { operaHouse } from "./opera-house";
import { barracks, landsDepartment, queenVictoriaBuilding, townHall } from "./sandstone";
import { fair, goldenTop, petals } from "./towers";

/** Three seconds and a half at full speed: phones hold the close shapes of less of the city, and a whole race stays under 160 MB. */
const AHEAD = 300;

export const MODELS: readonly Model[] = [
  harbourBridge,
  anzacBridge,
  operaHouse,
  goldenTop,
  townHall,
  queenVictoriaBuilding,
  saintAndrews,
  saintMarys,
  landsDepartment,
  barracks,
  petals,
  fair,
].map((model) => ({ ahead: AHEAD, ...model }));
