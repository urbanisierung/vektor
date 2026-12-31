import "@vektor/shell/shell.css";
import { loadPhysics } from "@vektor/physics";
import wasm from "@vektor/physics/physics.wasm?url";
import { runGame } from "@vektor/shell";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

runGame({
  // The railway works without its blocks, so nobody has to see an error for them.
  sim: async () => createSim(await loadPhysics(fetch(wasm)).catch(() => null)),
  views: VIEWS,
  cost: 53,
  parts: [],
  tier: () => null,
  phone: { shadowSize: 1024 },
  create,
});
