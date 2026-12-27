import type { Material } from "@vektor/engine";
import file from "../../../data/san-francisco.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import { MODELS } from "./models";
import { createStreet, onStreets, SIGNALS, STREET_LAMPS, traffic } from "./street";
import { WAY } from "./way";

/** The bridge's red lead, on what shows below the road's edges. */
const ORANGE = { baseColor: [0.4, 0.05, 0.016], roughness: 0.7 } satisfies Material;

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
  weather: "hour=18.68&sky=scattered&wetness=0.45",
  traffic,
  build(stage) {
    createDeck(stage, ORANGE);
    return [
      createSignals(stage, SIGNALS),
      createLamps({ ...stage, course: onStreets(stage.course) }, STREET_LAMPS),
      ...createStreet(stage),
    ];
  },
};
