import { PLANTS } from "@vektor/plants";
import file from "../../../data/london.json";
import { readCourse } from "../../course/course";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import { createTrees } from "../../street/trees";
import type { City } from "../city";
import { createDeck } from "./deck";
import { FRONTS } from "./fronts";
import { createFurniture } from "./furniture";
import { LAMPS } from "./lamps";
import { MODELS } from "./models";
import { SIGNALS } from "./signals";
import trees from "./trees.json";
import { PLANES } from "./trees";
import { traffic } from "./vehicles";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/london/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "london", white: true, left: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  weather: "day=95&hour=19.65&sky=scattered&cover=0.55&wetness=0.85",
  fronts: FRONTS,
  surfaces: [PLANTS],
  traffic,
  build(stage) {
    createDeck(stage);
    createFurniture(stage);
    createTrees(stage, trees, PLANES);
    return [createSignals(stage, SIGNALS), createLamps(stage, LAMPS)];
  },
};
