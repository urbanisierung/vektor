import { growUmbrella, PLANTS } from "@vektor/plants";
import file from "../../../data/rome.json";
import { readCourse } from "../../course/course";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import { createTrees } from "../../street/trees";
import type { City } from "../city";
import { createBridges } from "../paris/street";
import bare from "./bare.json";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
import pines from "./pines.json";
import planes from "./planes.json";
import { createObelisks, createSetts, LAMPS, roman, SETTS, SIGNALS } from "./street";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/rome/",
  course: readCourse(file),
  passages: WAY.passages,
  bare: bare as [number, number][],
  town: { front: "rome", white: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  ownBridges: true,
  surfaces: [PLANTS, SETTS],
  traffic: roman,
  weather: "hour=20.8&sky=scattered&wetness=0.3",
  build(stage) {
    createBridges(stage);
    createSetts(stage);
    createTrees(stage, planes, {
      kind: 0,
      size: 0.95,
      leaves: [0.78, 0.8, 0.6],
      bark: [1.25, 1.2, 1],
      glow: [0.26, 0.17, 0.07],
    });
    createTrees(stage, pines, {
      kind: 1,
      grow: growUmbrella,
      size: 1,
      leaves: [0.62, 0.72, 0.5],
      bark: [1.1, 0.86, 0.7],
      glow: [0.2, 0.15, 0.07],
    });
    return [createSignals(stage, SIGNALS), createLamps(stage, LAMPS), createObelisks(stage)];
  },
};
