import file from "../../../data/chicago.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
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
  ownBridges: true,
  weather: "hour=21&sky=scattered&wetness=0.6",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
