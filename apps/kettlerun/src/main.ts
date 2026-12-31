import "@vektor/shell/shell.css";
import { runGame, wantsLesson } from "@vektor/shell";
import { LEVELS } from "./core/levels";
import { lesson } from "./core/levels/lesson";
import { createSim } from "./core/sim";
import { create } from "./game";
import { VIEWS } from "./views";

/** One level a page: the next one is a new page, and the graphics memory of the last one is free again. */
const wanted = new URLSearchParams(location.search).get("level");
const level = wantsLesson() ? lesson : (LEVELS.find((l) => l.id === wanted) ?? LEVELS[0]!);

runGame({
  sim: async () => createSim(level),
  views: VIEWS,
  tier: () => null,
  cost: 60,
  parts: ["land"],
  phone: { shadowSize: 1024 },
  create,
});
