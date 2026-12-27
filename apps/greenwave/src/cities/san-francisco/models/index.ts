/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { darkTower, pyramid, transitTower } from "./downtown";
import { goldenGate } from "./golden-gate";
import { chinatownCorner, fairmont, graceCathedral, markHopkins, oldSaintMarys } from "./nob-hill";
import { coitTower, ferryBuilding, fort, palace, sutroTower } from "./shore";

export const MODELS: readonly Model[] = [
  goldenGate,
  fort,
  pyramid,
  transitTower,
  darkTower,
  graceCathedral,
  markHopkins,
  fairmont,
  palace,
  coitTower,
  oldSaintMarys,
  chinatownCorner,
  ferryBuilding,
  sutroTower,
];
