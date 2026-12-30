import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { LAYOUT } from "@vektor/tag-wasm";
import wasm from "@vektor/tag-wasm/sim.wasm?url";
import { create } from "./game";
import { loadSettings } from "./game/settings";
import { runToWall } from "./stage";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  socket: "/ws/tag",
  views: VIEWS,
  cost: 50,
  parts: [],
  tier: () => loadSettings().tier,
  create,
  stage: (sim, params) => {
    const n = (key: string, or: number) => Number(params.get(key) ?? or);
    if (params.has("wall")) return void runToWall(sim, n("bots", 5));
    sim.solo(n("bots", 5), 1, n("mode", 0), n("seed", 1));
  },
});
