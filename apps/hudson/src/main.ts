import "@vektor/shell/shell.css";
import { LAYOUT, options } from "@vektor/hudson-wasm";
import wasm from "@vektor/hudson-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create, retune } from "./game";
import { landmarkViews } from "./landmarks";
import { loadSettings } from "./play/settings";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // One player, no server: `session.online` stays false.
  socket: "",
  views: { ...VIEWS, ...landmarkViews(new URLSearchParams(location.search)) },
  tier: () => loadSettings().tier,
  create,
  mark: (_sim, says) => retune(says),
  // `?shot=own&start=1&ticks=120`: which of `STARTS` in crates/hudson; `aircraft=0..2`, `real=1`.
  stage: (sim, params) => {
    const { start = 0, aircraft = 0, real = 0 } = Object.fromEntries(params);
    sim.solo(0, 1, options(Number(start), Number(aircraft), Boolean(Number(real))), 1);
  },
});
