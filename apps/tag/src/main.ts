import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { LAYOUT } from "@vektor/tag-wasm";
import wasm from "@vektor/tag-wasm/sim.wasm?url";
import { create } from "./game";

runGame({
  wasm,
  layout: LAYOUT,
  socket: "/ws/tag",
  views: {
    plaza: { eye: [-18, 1.7, 18], at: [6, 2.5, -8] },
    above: { eye: [20, 13, 20], at: [-4, 0, -4] },
  },
  tier: () => null,
  create,
  stage: (sim, params) => sim.solo(Number(params.get("bots") ?? 3), 1, 0, 1),
});
