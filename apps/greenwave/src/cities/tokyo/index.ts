import file from "../../../data/tokyo.json";
import { readCourse } from "../../course/course";
import { createLamps } from "../../street/lamps";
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
  weather: "hour=22&sky=scattered&wetness=0.9",
  build(stage) {
    createDeck(stage);
    return [
      createSignals(stage, SIGNALS),
      createLamps(stage, LAMPS),
      createScreens(stage),
      createSigns(stage),
      createBeacons(stage),
    ];
  },
};
