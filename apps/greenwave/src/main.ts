import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { create, retune } from "./game";
import { createRide } from "./ride";
import { viewsAlong } from "./views";

runGame({
  sim: createRide,
  views: viewsAlong(new URLSearchParams(location.search)),
  tier: () => null,
  phone: { shadowSize: 512 },
  create,
  mark: (_sim, says) => retune(says),
});
