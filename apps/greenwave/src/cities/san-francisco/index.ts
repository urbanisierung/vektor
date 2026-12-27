import file from "../../../data/san-francisco.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import { MODELS } from "./models";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/san-francisco/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "san-francisco" },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  weather: "hour=21&sky=scattered&wetness=0.45",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
