import { PLANTS } from "@vektor/plants";
import file from "../../../data/paris.json";
import { readCourse } from "../../course/course";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import { createTrees, type TreeLook } from "../../street/trees";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
import { createBridges, LAMPS, SIGNALS } from "./street";
import { parisian } from "./traffic";
import trees from "./trees.json";
import { WAY } from "./way";

/** Plane trees: tall, pale bark, their leaves lit by the lamps. */
const PLANES: TreeLook = {
  kind: 0,
  size: 0.95,
  leaves: [0.8, 0.82, 0.62],
  bark: [1.25, 1.2, 1],
  glow: [0.3, 0.21, 0.09],
};

export const CITY: City = {
  base: "cities/paris/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "paris", white: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  ownBridges: true,
  surfaces: [PLANTS],
  traffic: parisian,
  weather: "hour=21.5&sky=scattered&wetness=0.6",
  build(stage) {
    createBridges(stage);
    createTrees(stage, trees, PLANES);
    return [createSignals(stage, SIGNALS), createLamps(stage, LAMPS)];
  },
};
