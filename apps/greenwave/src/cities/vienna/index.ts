import file from "../../../data/vienna.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import { MODELS } from "./models";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/vienna/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "vienna", white: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  weather: "hour=20.8&sky=scattered&wetness=0.6",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
