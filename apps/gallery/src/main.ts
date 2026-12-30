import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { arrived, create } from "./game";
import { isPlace } from "./places/floors";
import { pagesFor } from "./places/travel";
import { museumSolids } from "./places/world";
import { load } from "./play/settings";
import { START } from "./plan";
import { VIEWS } from "./views";
import { createWalk } from "./walk/walk";

const place = new URLSearchParams(location.search).get("place");

runGame({
  sim: async () => createWalk(museumSolids(), START),
  views: VIEWS,
  cost: 72,
  parts: [],
  tier() {
    const { tier } = load();
    return tier === "auto" ? null : tier;
  },
  picturePages: pagesFor(isPlace(place) ? place : "museum"),
  // Many lamps with shadows, a small screen.
  phone: { shadowSize: 1024, lean: true },
  create,
  arrived,
});
