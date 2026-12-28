/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { bankOfTriangles, bankWithFrame, koalaTowers, roundWindows } from "./central";
import { farShoreTower, islandTowerSmall, islandTowerTall, mastTower, roundTower } from "./towers";
import { clockTower, ferries, harbourHall, harbourWheel } from "./waterfront";

export const MODELS: readonly Model[] = [
  bankOfTriangles,
  bankWithFrame,
  islandTowerTall,
  islandTowerSmall,
  mastTower,
  harbourHall,
  farShoreTower,
  clockTower,
  harbourWheel,
  koalaTowers,
  roundWindows,
  roundTower,
  ferries,
];
