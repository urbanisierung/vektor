/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { BRIDGES } from "./bridges";
import { ELEVATED } from "./elevated";
import { LOOP } from "./loop";
import { NORTH } from "./north";
import { RIVER } from "./river";
import { nameSign } from "./sign";

/** Two seconds at 100 m/s: phones hold the close shapes of so little of the city that a whole race stays under 160 MB. */
const AHEAD = 200;

export const MODELS: readonly Model[] = [
  ...NORTH,
  ...RIVER,
  ...LOOP,
  ...ELEVATED,
  ...BRIDGES,
  nameSign,
].map((model) => ({ ahead: AHEAD, ...model }));
