/** The landmarks of each city one can fly over. */
import type { Place } from "../places";
import { MODELS as ALLGAEU } from "./allgaeu/models";
import { MODELS as DOLOMITES } from "./dolomites/models";
import type { LandmarkSet } from "./index";
import { MODELS as KARLSRUHE } from "./karlsruhe/models";
import { NEW_YORK_LANDMARKS } from "./new-york";
import { MODELS as VENICE } from "./venice/models";

/** By `Place.id`. Vite finds a worker only where its address stands written out. */
const SETS: Readonly<Record<string, LandmarkSet>> = {
  karlsruhe: {
    models: KARLSRUHE,
    worker: () => new Worker(new URL("./karlsruhe/worker.ts", import.meta.url), { type: "module" }),
  },
  allgaeu: {
    models: ALLGAEU,
    worker: () => new Worker(new URL("./allgaeu/worker.ts", import.meta.url), { type: "module" }),
  },
  dolomites: {
    models: DOLOMITES,
    worker: () => new Worker(new URL("./dolomites/worker.ts", import.meta.url), { type: "module" }),
  },
  venice: {
    models: VENICE,
    worker: () => new Worker(new URL("./venice/worker.ts", import.meta.url), { type: "module" }),
  },
};
export const landmarksOf = (place: Place): LandmarkSet => SETS[place.id] ?? NEW_YORK_LANDMARKS;
