import "@vektor/shell/shell.css";
import { loadPhysics } from "@vektor/physics";
import wasm from "@vektor/physics/physics.wasm?url";
import { runGame } from "@vektor/shell";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  sim: async () => createSim(await loadPhysics(fetch(wasm))),
  views: VIEWS,
  tier: () => null,
  cost: 50,
  parts: [],
  phone: { shadowSize: 1024 },
  create,
});
