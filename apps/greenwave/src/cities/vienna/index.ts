import { PLANTS } from "@vektor/plants";
import file from "../../../data/vienna.json";
import { readCourse } from "../../course/course";
import { createDeck } from "../../street/deck";
import { createSignals } from "../../street/signals";
import { createTrees, type TreeLook } from "../../street/trees";
import { createFloodlights } from "../../street/floodlights";
import type { City } from "../city";
import { createFinish } from "./finish";
import { FLOODS } from "./floodlights";
import bare from "./bare.json";
import fronts from "./fronts.wgsl?raw";
import { MODELS } from "./models";
import { createPillars, createRopes, createTrams, offTracks, SIGNALS } from "./street";
import { viennese } from "./traffic";
import trees from "./trees.json";
import { WAY } from "./way";

/** Limes, maples and chestnuts of the Ring: dense, dark green, lit from the lamps below. */
const LIMES: TreeLook = {
  kind: 0,
  size: 0.88,
  leaves: [0.95, 1.05, 0.62],
  bark: [0.8, 0.76, 0.7],
  glow: [0.17, 0.15, 0.06],
};

export const CITY: City = {
  base: "cities/vienna/",
  course: readCourse(file),
  passages: WAY.passages,
  // What of the map's raised roads stands in the course, and the ramps before the Parliament, which its model draws.
  bare: [
    ...(bare as [number, number][]),
    // Climbs from the quay onto the bridge: `make-bare.ts` passes over roads that are on the ground at one end.
    [1184, -1597],
    [1256, -1648],
    [545, -581],
    [543, -570],
    [540, -556],
    [537, -543],
    [535, -527],
    [534, -522],
    [536, -516],
    [540, -512],
    [547, -508],
    [560, -504],
    [580, -610],
    [577, -591],
    [570, -556],
    [566, -539],
    [553, -471],
    [566, -593],
    [559, -592],
    [554, -591],
    [549, -588],
  ],
  town: { front: "vienna", white: true },
  reach: 6144,
  landmarks: {
    models: MODELS,
    worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  },
  fronts,
  ownBridges: true,
  surfaces: [PLANTS],
  traffic: viennese,
  weather: "hour=21.2&sky=scattered&wetness=0.6",
  build(stage) {
    createDeck(stage, {
      baseColor: [0.16, 0.24, 0.19],
      roughness: 0.6,
      metallic: 0.3,
    });
    createTrees(stage, offTracks(trees, stage.course), LIMES);
    createPillars(stage);
    return [
      createSignals(stage, SIGNALS),
      createRopes(stage),
      createTrams(stage),
      createFinish(stage),
      createFloodlights(stage, FLOODS, 44),
    ];
  },
};
