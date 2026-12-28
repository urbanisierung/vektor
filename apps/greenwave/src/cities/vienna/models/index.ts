/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { NORTH } from "./north";
import { SOUTH } from "./south";
import { praterstern } from "./praterstern";
import { wheel } from "./wheel";

export const MODELS: readonly Model[] = [...SOUTH, ...NORTH, praterstern, wheel];
