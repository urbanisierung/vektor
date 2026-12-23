import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { spotOf } from "./building/plan";
import { boxes, buildingBoxes, passableDoors } from "./building/solids";
import { VIEWS } from "./building/views";
import { create } from "./game";
import { createWalk } from "./walk/walk";

runGame({
  sim: async () => {
    const solids = boxes(buildingBoxes());
    return createWalk(solids, spotOf("desk", "start"), passableDoors(solids));
  },
  views: VIEWS,
  tier: () => null,
  create,
});
