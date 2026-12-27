import file from "../../../data/hong-kong.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createLamps } from "../../street/lamps";
import { LAMPS } from "./street/lamps";
import { SIGNALS } from "./street/signals";
import { traffic } from "./street/traffic";
import { createTrams } from "./street/trams";
import { createSignals } from "../../street/signals";
import type { City } from "../city";
import fronts from "./fronts.wgsl?raw";
import bare from "./street/bare.json";
import { createPiers } from "./street/piers";
import { createSigns } from "./street/signs";
import { MODELS } from "./models";
import { WAY } from "./way";

const CONCRETE = { baseColor: [0.36, 0.35, 0.33], roughness: 0.9, porosity: 0.6 } as const;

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
  fronts,
  traffic,
  weather: "hour=20.5&sky=broken&wetness=0.8",
  build(stage) {
    // Where a flyover of the map stood in the way the course has its own roadway, too.
    const own = new Set(bare);
    const points = stage.course.points.map((p, i) => (own.has(i) ? { ...p, deck: true } : p));
    createDeck({ ...stage, course: { ...stage.course, points } }, CONCRETE);
    createPiers(stage);
    return [
      createSignals(stage, SIGNALS),
      createLamps(stage, LAMPS),
      createTrams(stage),
      createSigns(stage),
    ];
  },
};
