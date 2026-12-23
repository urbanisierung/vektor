import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/heist-wasm";
import wasm from "@vektor/heist-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create } from "./game";

runGame({
  wasm,
  layout: LAYOUT,
  socket: "/ws/heist",
  views: {
    atrium: { eye: [-13, 2.2, 9], at: [4, 1.8, -4] },
    turret: { eye: [14, 5.5, 10], at: [-4, 0, -2] },
  },
  tier: () => null,
  create,
  stage: (sim, params) =>
    sim.solo(Number(params.get("bots") ?? 4), 1, Number(params.get("side") ?? 0), 1),
});
