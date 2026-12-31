import "@vektor/shell/shell.css";
import { LAYOUT } from "@vektor/football-wasm";
import wasm from "@vektor/football-wasm/sim.wasm?url";
import { runGame, wantsLesson } from "@vektor/shell";
import { create, kickOff } from "./game";
import { lessonAddress } from "./play/school/lessons";
import { loadSettings } from "./play/settings";
import { poseStill } from "./show";
import { VIEWS } from "./views";

// `?learn` is the school; its address takes over, so that a way out of it is one.
if (wantsLesson()) history.replaceState(null, "", lessonAddress(location.search));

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
