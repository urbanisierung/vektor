import "@vektor/shell/shell.css";
import { isPhone, runGame } from "@vektor/shell";
import type { Sim } from "@vektor/shell";
import { CommandKind, Flag, LAYOUT, openValley, Place } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url";
import { create } from "./game";
import { chooseLevels } from "./places/kit";
import { tierFrom } from "./play/menu-layout";
import { loadSettings } from "./play/settings";
import { VIEWS } from "./views";

/** Turns the light at once. */
function turn(sim: Sim, hour: number): void {
  const valley = openValley(sim);
  valley.command(CommandKind.setFlag, Flag.HOURS + hour);
  valley.command(CommandKind.turnTo, hour);
  for (let i = 0; i < 200; i++) sim.step();
}

runGame({
  wasm,
  prepareWorker: () => new Worker(new URL("./sim.worker.ts", import.meta.url), { type: "module" }),
  layout: LAYOUT,
  // Nobody plays this online: `session.online` stays false.
  socket: "",
  views: VIEWS,
  cost: 77,
  parts: ["land"],
  tier: () => tierFrom(loadSettings().tier, isPhone()),
  // Only the lamp throws shadows.
  phone: { shadowSize: 512, lean: true },
  create,
  arrived: chooseLevels,
  // An hour per view: `?shot=valley@1,valley@4&settle=5`.
  mark: (sim, hour) => turn(sim, Number(hour)),
  // `?shot=...&place=5&hour=3&lamp&moves=300,1;20,1,-90,1`: before the still, ticks, forward, yaw in degrees and buttons.
  stage: (sim, params) => {
    const valley = openValley(sim);
    const n = (key: string, or: number) => Number(params.get(key) ?? or);
    sim.solo(0, 1, n("place", Place.haverley), 1);
    for (let tool = 0; tool < 3; tool++) valley.command(CommandKind.setFlag, Flag.TOOLS + tool);
    const hour = n("hour", 0);
    if (hour > 0) turn(sim, hour);
    // `foe=1&extra=0&act=16&since=20`: a warden in front of Tam, see `FoeKind` and `FoeAct`.
    if (params.has("foe")) {
      const bits = n("foe", 1) | (n("extra", 0) << 4) | (n("act", 0) << 8) | (n("since", 0) << 16);
      valley.command(CommandKind.putFoe, bits);
    }
    if (params.has("lamp")) valley.command(CommandKind.lamp, 1);
    for (const move of params.get("moves")?.split(";") ?? []) {
      const [ticks = 0, y = 0, yaw = 0, buttons = 0] = move.split(",").map(Number);
      sim.setControls({ x: 0, y, yaw: (yaw * Math.PI) / 180, pitch: 0, buttons });
      for (let i = 0; i < ticks; i++) sim.step();
    }
  },
});
