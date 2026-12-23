import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { CommandKind, Flag, LAYOUT, openValley, Place } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  wasm,
  layout: LAYOUT,
  // Nobody plays this online: `session.online` stays false.
  socket: "",
  views: VIEWS,
  tier: () => null,
  create,
  // `?shot=...&place=5&hour=3&lamp`
  stage: (sim, params) => {
    const valley = openValley(sim);
    const n = (key: string, or: number) => Number(params.get(key) ?? or);
    sim.solo(0, 1, n("place", Place.haverley), 1);
    for (let tool = 0; tool < 3; tool++) valley.command(CommandKind.setFlag, Flag.TOOLS + tool);
    const hour = n("hour", 0);
    valley.command(CommandKind.setFlag, Flag.HOURS + hour);
    valley.command(CommandKind.turnTo, hour);
    // `foe=1&extra=0&act=16&since=20`: a warden in front of Tam, see `FoeKind` and `FoeAct`.
    if (params.has("foe")) {
      const bits = n("foe", 1) | (n("extra", 0) << 4) | (n("act", 0) << 8) | (n("since", 0) << 16);
      valley.command(CommandKind.putFoe, bits);
    }
    if (hour > 0) for (let i = 0; i < 200; i++) sim.step();
  },
});
