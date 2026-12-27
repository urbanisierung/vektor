import file from "../../../data/rome.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/rome/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "rome", white: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  weather: "hour=20.8&sky=scattered&wetness=0.3",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
