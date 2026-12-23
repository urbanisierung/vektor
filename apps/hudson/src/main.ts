import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/hudson-wasm";
import wasm from "@vektor/hudson-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create } from "./game";
import { loadSettings } from "./play/settings";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // One player, no server: `session.online` stays false.
  socket: "",
  views: VIEWS,
  tier: () => loadSettings().tier,
  create,
  // `?shot=own&start=1&ticks=120`: which of the starts, see `STARTS` in crates/hudson.
  stage: (sim, params) => sim.solo(0, 1, Number(params.get("start") ?? 0), 1),
});
