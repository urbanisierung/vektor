import { PLANTS } from "@vektor/plants";
import file from "../../../data/chicago.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createSignals } from "../../street/signals";
import { createTrees } from "../../street/trees";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
import { createStreetLamps } from "./street/lamps";
import { SIGNALS } from "./street/signals";
import { traffic } from "./street/traffic";
import { createTrains } from "./street/trains";
import trees from "./trees.json";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/chicago/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "chicago" },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  surfaces: [PLANTS],
  traffic,
  ownBridges: true,
  weather: "hour=21&sky=scattered&wetness=0.6",
  build(stage) {
    // Wacker Drive's upper storey: concrete.
    createDeck(stage, { baseColor: [0.3, 0.29, 0.27], roughness: 0.9 });
    // Honey locusts and elms: light leaves, dark bark.
    createTrees(stage, trees, {
      kind: 0,
      size: 0.72,
      leaves: [1.05, 1.15, 0.6],
      bark: [0.6, 0.56, 0.5],
      glow: [0.17, 0.14, 0.05],
    });
    return [createSignals(stage, SIGNALS), createStreetLamps(stage), createTrains(stage)];
  },
};
