import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/heist-wasm";
import wasm from "@vektor/heist-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create } from "./game";
import { loadSettings } from "./play/settings";

runGame({
  wasm,
  layout: LAYOUT,
  socket: "/ws/heist",
  views: {
    atrium: { eye: [2.6, 1.7, 14], at: [-2, 2.4, -4] },
    above: { eye: [-3.4, 7.3, 14.4], at: [1.2, 1.2, 0] },
    ramp: { eye: [-2.5, 1.5, -10.6], at: [2.6, 3.4, 6] },
    server: { eye: [-9.2, 1.6, -0.9], at: [-15, 1.2, -8.6] },
    gallery: { eye: [-8.6, 1.7, 14.2], at: [-16.5, 1.3, 4] },
    engine: { eye: [9, 1.7, 1.2], at: [15.5, 1, 7.5] },
    vault: { eye: [8.6, 1.7, -0.9], at: [16, 1.2, -9] },
    corridor: { eye: [-12, 1.5, -12.3], at: [6, 1.1, -13.6] },
    upper: { eye: [-8.6, 5.8, 1.2], at: [-16, 5.3, 11] },
    paintings: { eye: [18.6, 5.8, 1.4], at: [10.5, 5.3, 9.5] },
    mezzanine: { eye: [-5.6, 5.8, -14.4], at: [3, 4.6, -4] },
    vent: { eye: [-7, 3.25, 9], at: [-7, 3.1, -4] },
  },
  cost: 39,
  parts: [],
  tier: () => loadSettings().tier,
  create,
  stage: (sim, params) =>
    sim.solo(Number(params.get("bots") ?? 4), 1, Number(params.get("side") ?? 0), 1),
});
