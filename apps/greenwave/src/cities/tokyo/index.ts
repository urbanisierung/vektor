import file from "../../../data/tokyo.json";
import { readCourse } from "../../course/course";
import { PLANTS } from "@vektor/plants";
import { createLamps } from "../../street/lamps";
import { createTrees } from "../../street/trees";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import { createBeacons } from "./street/beacons";
import { LAMPS } from "./street/lamps";
import { createDeck } from "./street/deck";
import { createScreens } from "./street/screens";
import { SIGNALS } from "./street/signals";
import { createSigns } from "./street/signs";
import { traffic } from "./street/traffic";
import { MODELS } from "./models";
import trees from "./trees.json";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/tokyo/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "tokyo", white: true, left: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  traffic,
  surfaces: [PLANTS],
  weather: "hour=22&sky=scattered&wetness=0.9",
  build(stage) {
    createDeck(stage);
    // Zelkovas, still green.
    createTrees(stage, trees, {
      kind: 0,
      size: 0.68,
      leaves: [0.8, 0.95, 0.6],
      bark: [0.7, 0.68, 0.64],
      glow: [0.02, 0.025, 0.012],
    });
    return [
      createSignals(stage, SIGNALS),
      createLamps(stage, LAMPS),
      createScreens(stage),
      createSigns(stage),
      createBeacons(stage),
    ];
  },
};
