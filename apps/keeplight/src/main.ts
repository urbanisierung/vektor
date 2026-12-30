import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { openLibrary, openShelf } from "./cards/library";
import { starters } from "./cards/starters";
import { createFlight } from "./fly/flight";
import { create } from "./game";
import { VIEWS } from "./views";

/** The ground is made with the world; until then there is only the sea. */
const ground = { height: (_x: number, _z: number): number => -15 };
const library = openLibrary(await openShelf(), starters);
const { settings } = await library;

runGame({
  sim: async () => createFlight((x, z) => ground.height(x, z)),
  views: VIEWS,
  cost: 59,
  parts: ["land"],
  tier: () => (settings.tier === "auto" ? null : settings.tier),
  phone: { shadowSize: 1024, lean: true },
  create: async (engine, sim, session, still) =>
    create(engine, sim as ReturnType<typeof createFlight>, session, still, await library, ground),
});
