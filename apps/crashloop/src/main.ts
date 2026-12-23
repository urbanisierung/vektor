import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { spotOf } from "./building/plan";
import { boxes, buildingBoxes } from "./building/solids";
import { create } from "./game";
import { createWalk } from "./walk/walk";

runGame({
  sim: async () => createWalk(boxes(buildingBoxes()), spotOf("desk", "start")),
  views: {
    desk: { eye: [20, 5.7, 3.4], at: [25.5, 4.9, 11] },
    lobby: { eye: [6.5, 2, 21], at: [-3, 2.4, 6] },
    console: { eye: [9.6, 1.9, 3.6], at: [22, 0.8, 15] },
    nodes: { eye: [-13.6, 1.8, -3.6], at: [-24, 1.6, -15] },
    platform: { eye: [-6.4, 1.8, -3.4], at: [4, 0.8, -11] },
  },
  tier: () => null,
  create,
});
