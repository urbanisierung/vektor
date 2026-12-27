import file from "../../../data/new-york.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import { WAY } from "./way";

export const CITY: City = {
  base: "",
  course: readCourse(file),
  passages: WAY.passages,
  // A night in October after the rain.
  weather: "hour=21.5&sky=scattered&wetness=0.6",
  build(stage) {
    createDeck(stage);
    return [createSignals(stage), createLamps(stage)];
  },
};
