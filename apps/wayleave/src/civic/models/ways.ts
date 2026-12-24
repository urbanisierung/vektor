/** Depots, station, harbour. */
import type { Model } from "../kit/model";
import { busDepot, tramDepot } from "./depot";
import { harbour } from "./harbour";
import { railwayStation } from "./station";

export const waysModels: readonly Model[] = [busDepot, tramDepot, railwayStation, harbour];
