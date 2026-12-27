import type { Material } from "@vektor/engine";
import file from "../../../data/san-francisco.json";
import { PLANTS } from "@vektor/plants";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import { createTrees } from "../../street/trees";
import type { City } from "../city";
import { MODELS } from "./models";
import pines from "./pines.json";
import { createStreet, onStreets, SIGNALS, STREET_LAMPS, traffic } from "./street";
import trees from "./trees.json";
import { BARE, WAY } from "./way";

/** The bridge's red lead, on what shows below the road's edges. */
const ORANGE = { baseColor: [0.4, 0.05, 0.016], roughness: 0.7 } satisfies Material;

export const CITY: City = {
  base: "cities/san-francisco/",
  course: readCourse(file),
  passages: WAY.passages,
  bare: BARE,
  town: { front: "san-francisco" },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  weather: "hour=18.68&sky=scattered&wetness=0.45",
  traffic,
  surfaces: [PLANTS],
  build(stage) {
    createDeck(stage, ORANGE);
    // Broad crowns along the streets, tall pines in the Presidio.
    createTrees(stage, trees, {
      kind: 0,
      size: 0.72,
      leaves: [0.5, 0.62, 0.42],
      bark: [0.8, 0.76, 0.7],
      glow: [0.5, 0.4, 0.17],
    });
    createTrees(stage, pines, {
      kind: 1,
      size: 1.15,
      leaves: [0.42, 0.52, 0.4],
      bark: [0.5, 0.42, 0.36],
      glow: [0.05, 0.055, 0.045],
    });
    return [
      createSignals(stage, SIGNALS),
      createLamps({ ...stage, course: onStreets(stage.course) }, STREET_LAMPS),
      ...createStreet(stage),
    ];
  },
};
