import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { PAGES } from "./art/stream";
import { boxes, buildingBlocks } from "./build/solids";
import { create } from "./game";
import { load } from "./play/settings";
import { START } from "./plan";
import { VIEWS } from "./views";
import { createWalk } from "./walk/walk";

runGame({
  sim: async () => createWalk(boxes(buildingBlocks()), START),
  views: VIEWS,
  tier() {
    const { tier } = load();
    return tier === "auto" ? null : tier;
  },
  picturePages: PAGES,
  // Many lamps with shadows, a small screen.
  phone: { shadowSize: 1024, lean: true },
  create,
});
