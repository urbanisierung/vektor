import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { spotOf } from "./building/plan";
import { boxes, buildingBoxes, passableDoors } from "./building/solids";
import { VIEWS } from "./building/views";
import { create } from "./game";
import { propSolids } from "./props/place";
import { loadSettings } from "./settings";
import { createWalk } from "./walk/walk";

runGame({
  sim: async () => {
    const solids = boxes([...propSolids(), ...buildingBoxes()]);
    return createWalk(solids, spotOf("desk", "start"), passableDoors(solids));
  },
  views: VIEWS,
  phone: { lean: true },
  cost: 57,
  parts: [],
  tier: () => loadSettings().tier,
  create,
});
