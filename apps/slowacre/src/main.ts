import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(),
  views: VIEWS,
  tier: () => null,
  cost: 55,
  parts: ["land"],
  phone: { shadowSize: 1024, lean: true },
  mark: (_, says) => void (document.documentElement.dataset["mark"] = says),
  create,
});
