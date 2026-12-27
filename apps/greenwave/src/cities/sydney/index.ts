import { PLANTS } from "@vektor/plants";
import file from "../../../data/sydney.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import { createTrees } from "../../street/trees";
import type { Material } from "@vektor/engine";
import type { City } from "../city";
import bare from "./bare.json";
import { createFloodlights } from "../../street/floodlights";
import { FLOODS } from "./floodlights";
import { MODELS } from "./models";
import { createFerries, LAMPS, SIGNALS, traffic } from "./street";
import trees from "./trees.json";
import { WAY } from "./way";

const CONCRETE = { baseColor: [0.32, 0.31, 0.29], roughness: 0.85 } satisfies Material;

export const CITY: City = {
  base: "cities/sydney/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "sydney", white: true, left: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  ownBridges: true,
  bare: bare as [number, number][],
  surfaces: [PLANTS],
  traffic,
  weather: "hour=18.8&sky=scattered&wetness=0.45",
  build(stage) {
    createDeck(stage, CONCRETE);
    // Moreton Bay figs: broad, heavy, dark crowns on grey trunks.
    createTrees(stage, trees, {
      kind: 0,
      size: 1.02,
      leaves: [0.42, 0.55, 0.34],
      bark: [0.86, 0.82, 0.76],
      glow: [0.1, 0.105, 0.045],
    });
    return [
      createSignals(stage, SIGNALS),
      createLamps(stage, LAMPS),
      createFerries(stage),
      createFloodlights(stage, FLOODS),
    ];
  },
};
