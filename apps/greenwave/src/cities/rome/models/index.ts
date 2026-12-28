/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { CENTRE } from "./centre";
import { DOMES } from "./domes";
import { TIBER } from "./tiber";

/** Three seconds and a half at full speed: phones hold the close shapes of less of the city, and a whole race stays under 160 MB. */
const AHEAD = 300;

export const MODELS: readonly Model[] = [...CENTRE, ...TIBER, ...DOMES].map((model) => ({
  ahead: AHEAD,
  ...model,
}));
