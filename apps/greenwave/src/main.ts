import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/greenwave-wasm";
import wasm from "@vektor/greenwave-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { CITY, create, relight, retune, stage } from "./game";
import { viewsAlong } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // Rooms come later: `session.online` stays false.
  socket: "",
  views: viewsAlong(new URLSearchParams(location.search), CITY.course),
  cost: 43,
  parts: ["town", "crowd", "clouds", "panes"],
  tier: () => null,
  phone: { shadowSize: 512, lean: true },
  create,
  stage,
  mark: (_sim, says) => retune(says),
  arrived: () => relight(),
});
