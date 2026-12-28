import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(),
  views: VIEWS,
  cost: 53,
  tier: () => null,
  phone: { shadowSize: 1024 },
  create,
});
