/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { CENTRE } from "./centre";
import { DOMES } from "./domes";
import { TIBER } from "./tiber";

export const MODELS: readonly Model[] = [...CENTRE, ...TIBER, ...DOMES];
