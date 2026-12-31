import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { createSim, type KnellSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(),
  views: VIEWS,
  mark: (sim, says) => ((sim as KnellSim).says = says),
  tier: () => null,
  cost: 30,
  parts: [],
  phone: { shadowSize: 1024 },
  create,
});
