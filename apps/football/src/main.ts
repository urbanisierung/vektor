import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/football-wasm";
import wasm from "@vektor/football-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create, kickOff } from "./game";
import { loadSettings } from "./play/settings";
import { poseStill } from "./show";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // Everybody plays at this screen: `session.online` stays false.
  socket: "",
  views: VIEWS,
  phone: { lean: true },
  cost: 77,
  parts: ["fans", "pitch"],
  tier: () => {
    const { quality } = loadSettings();
    return quality === "auto" ? null : quality;
  },
  create,
  mark: (_sim, says) => poseStill(says),
  // `?shot=own&seed=3&ticks=900&home=spree&away=farol`: the computer plays both teams until then.
  stage: (sim, params) => kickOff(sim, params),
});
