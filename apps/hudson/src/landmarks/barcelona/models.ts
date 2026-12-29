/** All landmarks of Barcelona that have a model. */
import type { Model } from "../kit/model";
import { CITY } from "./city";
import { HILLS } from "./hills";
import { MONTJUIC } from "./montjuic";
import { MONTSERRAT } from "./montserrat";
import { SAGRADA } from "./sagrada";

export const MODELS: readonly Model[] = [...SAGRADA, ...CITY, ...HILLS, ...MONTJUIC, ...MONTSERRAT];
