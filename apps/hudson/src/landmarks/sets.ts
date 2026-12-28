/** The landmarks of each city one can fly over. */
import { KARLSRUHE } from "../places/karlsruhe";
import type { Place } from "../places";
import type { LandmarkSet } from "./index";
import { MODELS as OF_KARLSRUHE } from "./karlsruhe/models";
import { NEW_YORK_LANDMARKS } from "./new-york";

export const landmarksOf = (place: Place): LandmarkSet =>
  place === KARLSRUHE
    ? {
        models: OF_KARLSRUHE,
        worker: () =>
          new Worker(new URL("./karlsruhe/worker.ts", import.meta.url), { type: "module" }),
      }
    : NEW_YORK_LANDMARKS;
