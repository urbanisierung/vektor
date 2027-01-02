/** The landmarks of each city one can fly over. */
import type { Place } from "../places";
import { MODELS as ALLGAEU } from "./allgaeu/models";
import { MODELS as DOLOMITES } from "./dolomites/models";
import { MODELS as MONTBLANC } from "./montblanc/models";
import { MODELS as COSTABRAVA } from "./costabrava/models";
import { MODELS as BARCELONA } from "./barcelona/models";
import { MODELS as COMO } from "./como/models";
import { MODELS as CINQUETERRE } from "./cinqueterre/models";
import { MODELS as LATIUM } from "./latium/models";
import { MODELS as JUNGFRAU } from "./jungfrau/models";
import { MODELS as MATTERHORN } from "./matterhorn/models";
import { MODELS as RIVIERA } from "./riviera/models";
import { MODELS as LORELEY } from "./loreley/models";
import { MODELS as COLOGNE } from "./cologne/models";
import { MODELS as AMSTERDAM } from "./amsterdam/models";
import { MODELS as ETRETAT } from "./etretat/models";
import { MODELS as ILE_DE_FRANCE } from "./iledefrance/models";
import { MODELS as MONT_SAINT_MICHEL } from "./montsaintmichel/models";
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
  montblanc: {
    models: MONTBLANC,
    worker: () => new Worker(new URL("./montblanc/worker.ts", import.meta.url), { type: "module" }),
  },
  costabrava: {
    models: COSTABRAVA,
    worker: () =>
      new Worker(new URL("./costabrava/worker.ts", import.meta.url), { type: "module" }),
  },
  barcelona: {
    models: BARCELONA,
    worker: () => new Worker(new URL("./barcelona/worker.ts", import.meta.url), { type: "module" }),
  },
  como: {
    models: COMO,
    worker: () => new Worker(new URL("./como/worker.ts", import.meta.url), { type: "module" }),
  },
  cinqueterre: {
    models: CINQUETERRE,
    worker: () =>
      new Worker(new URL("./cinqueterre/worker.ts", import.meta.url), { type: "module" }),
  },
  latium: {
    models: LATIUM,
    worker: () => new Worker(new URL("./latium/worker.ts", import.meta.url), { type: "module" }),
  },
  jungfrau: {
    models: JUNGFRAU,
    worker: () => new Worker(new URL("./jungfrau/worker.ts", import.meta.url), { type: "module" }),
  },
  matterhorn: {
    models: MATTERHORN,
    worker: () =>
      new Worker(new URL("./matterhorn/worker.ts", import.meta.url), { type: "module" }),
  },
  riviera: {
    models: RIVIERA,
    worker: () => new Worker(new URL("./riviera/worker.ts", import.meta.url), { type: "module" }),
  },
  loreley: {
    models: LORELEY,
    worker: () => new Worker(new URL("./loreley/worker.ts", import.meta.url), { type: "module" }),
  },
  cologne: {
    models: COLOGNE,
    worker: () => new Worker(new URL("./cologne/worker.ts", import.meta.url), { type: "module" }),
  },
  amsterdam: {
    models: AMSTERDAM,
    worker: () => new Worker(new URL("./amsterdam/worker.ts", import.meta.url), { type: "module" }),
  },
  iledefrance: {
    models: ILE_DE_FRANCE,
    worker: () =>
      new Worker(new URL("./iledefrance/worker.ts", import.meta.url), { type: "module" }),
  },
  etretat: {
    models: ETRETAT,
    worker: () => new Worker(new URL("./etretat/worker.ts", import.meta.url), { type: "module" }),
  },
  montsaintmichel: {
    models: MONT_SAINT_MICHEL,
    worker: () =>
      new Worker(new URL("./montsaintmichel/worker.ts", import.meta.url), { type: "module" }),
  },
};
export const landmarksOf = (place: Place): LandmarkSet => SETS[place.id] ?? NEW_YORK_LANDMARKS;
