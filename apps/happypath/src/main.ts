import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@vektor/shell/shell.css";
import "./play/game.css";
import { runGame } from "@vektor/shell";
import { createGame } from "./play/game";
import { createSim, type PathSim } from "./play/sim";
import { createStill } from "./still";

runGame({
  // The names in the world are drawn on canvases, which use a font only once it is there.
  sim: async () => {
    await Promise.all(
      ['500 16px "Barlow Condensed"', '600 16px "Barlow Condensed"'].map((f) =>
        document.fonts.load(f),
      ),
    );
    return createSim();
  },
  views: {},
  tier: () => null,
  cost: 60,
  parts: ["land"],
  phone: { shadowSize: 1024 },
  create: (engine, sim, session, still) =>
    still && !new URLSearchParams(location.search).get("shot")!.startsWith("play")
      ? createStill(engine)
      : createGame(engine, sim as PathSim, session),
});
