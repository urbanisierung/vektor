import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/formula-wasm";
import wasm from "@vektor/formula-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create, stage } from "./game";
import { arrived, mark, VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // Solo for now: `session.online` stays false.
  socket: "",
  views: VIEWS,
  tier: () => null,
  // No lamp casts a shadow here; the sun has maps of its own.
  cost: 80,
  parts: ["land", "crowd", "fans", "track", "panes"],
  phone: { shadowSize: 512, lean: true },
  create,
  stage,
  mark,
  arrived,
});
