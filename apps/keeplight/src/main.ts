import "@vektor/shell/shell.css";
import { runGame, wantsLesson } from "@vektor/shell";
import { openLibrary, openShelf } from "./cards/library";
import { starters } from "./cards/starters";
import { createFlight } from "./fly/flight";
import { create } from "./game";
import { lessonSet, lessonShelf } from "./play/learn";
import { VIEWS } from "./views";

/** The ground is made with the world; until then there is only the sea. */
const ground = { height: (_x: number, _z: number): number => -15 };
const own = await openLibrary(await openShelf(), starters);
const { settings } = own;
/** The lesson has a sea of its own: what the player knows stays as it is. */
const library = wantsLesson()
  ? await openLibrary(lessonShelf, lessonSet).then((l) => Object.assign(l, { settings }))
  : own;

runGame({
  sim: async () => createFlight((x, z) => ground.height(x, z)),
  views: VIEWS,
  cost: 59,
  parts: ["land"],
  tier: () => (settings.tier === "auto" ? null : settings.tier),
  phone: { shadowSize: 1024, lean: true },
  create: (engine, sim, session, still) =>
    create(engine, sim as ReturnType<typeof createFlight>, session, still, library, ground),
});
