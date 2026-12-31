import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(),
  views: VIEWS,
  tier: () => null,
  cost: 30,
  parts: [],
  phone: { shadowSize: 1024 },
  mark: (_, name) => void (document.documentElement.dataset["mark"] = name),
  create,
});
