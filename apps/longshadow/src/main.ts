import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { CommandKind, Flag, LAYOUT, openValley, Place } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url";
import { create } from "./game";
import { loadSettings } from "./play/settings";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // Nobody plays this online: `session.online` stays false.
  socket: "",
  views: VIEWS,
  tier: () => loadSettings().tier,
  create,
  // `?shot=...&place=5&hour=3&lamp`
  stage: (sim, params) => {
    const valley = openValley(sim);
    const n = (key: string, or: number) => Number(params.get(key) ?? or);
    sim.solo(0, 1, n("place", Place.haverley), 1);
    const hour = n("hour", 0);
    valley.command(CommandKind.setFlag, Flag.HOURS + hour);
    valley.command(CommandKind.turnTo, hour);
    if (hour > 0) for (let i = 0; i < 200; i++) sim.step();
  },
});
