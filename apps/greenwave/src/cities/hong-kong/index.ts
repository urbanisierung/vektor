import file from "../../../data/hong-kong.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import { MODELS } from "./models";
import { WAY } from "./way";

export const CITY: City = {
  base: "cities/hong-kong/",
  course: readCourse(file),
  passages: WAY.passages,
  town: { front: "hong-kong", white: true, left: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  weather: "hour=20.5&sky=broken&wetness=0.8",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
