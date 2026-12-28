import "@vektor/shell/shell.css";
import { LAYOUT, openPilot, options } from "@vektor/hudson-wasm";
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
  cost: 89,
  tier: () => loadSettings().tier,
  // No lamp casts a shadow here; the sun has maps of its own.
  phone: { shadowSize: 512, lean: true },
  create,
  mark: (_sim, says) => retune(says),
  // `?shot=own&start=1&ticks=120`: which of `STARTS` in crates/hudson; `aircraft=0..2`, `real=1`.
  stage: (sim, params) => {
    const { start = 0, aircraft = 0, real = 0 } = Object.fromEntries(params);
    sim.solo(0, 1, options(Number(start), Number(aircraft), Boolean(Number(real))), 1);
    // `&put=x,y,z,heading`: fly on from there, heading in degrees.
    const put = params.get("put")?.split(",").map(Number);
    if (put) openPilot(sim).put(put[0]!, put[1]!, put[2]!, ((put[3] ?? 0) * Math.PI) / 180);
  },
});
