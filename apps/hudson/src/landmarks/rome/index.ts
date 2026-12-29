/** The landmarks of Rome on the map of Green Wave (origin 12.48, 41.896); latium/models.ts moves them to Hudson's map. */
import type { Model } from "../kit/model";
import { CENTRE } from "./centre";
import { DOMES } from "./domes";
import { TIBER } from "./tiber";

export const ROME: readonly Model[] = [...CENTRE, ...TIBER, ...DOMES];
