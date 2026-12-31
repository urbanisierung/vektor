import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { createSim, type NightSim } from "./core/sim";
import { create } from "./game";
import { mark } from "./still";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(),
  views: VIEWS,
  tier: () => null,
  cost: 30,
  parts: [],
  phone: { shadowSize: 1024 },
  create,
  mark: (sim, says) => mark(sim as NightSim, says),
});
