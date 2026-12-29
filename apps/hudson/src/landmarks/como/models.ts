/** All landmarks of Lake Como that have a model. */
import type { Model } from "../kit/model";
import { HEIGHTS } from "./heights";
import { SHORES } from "./shores";
import { TOWN } from "./town";
import { VILLAS } from "./villas";

export const MODELS: readonly Model[] = [...SHORES, ...VILLAS, ...TOWN, ...HEIGHTS];
