/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { bridge } from "./bridge";
import { RAISED } from "./raised";
import { tower } from "./tower";

export const MODELS: readonly Model[] = [bridge, tower, ...RAISED];
