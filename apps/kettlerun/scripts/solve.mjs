/** `node scripts/solve.mjs [level|all] [dry,slow,sugar] [trace]`: is there a way? */
import { createServer } from "vite-plus";
const server = await createServer({
  server: { middlewareMode: true, ws: false, hmr: false },
  appType: "custom",
  logLevel: "error",
  configFile: false,
});
const { LEVELS } = await server.ssrLoadModule("/src/core/levels/index.ts");
const { solve } = await server.ssrLoadModule("/src/core/solve.ts");
const [id, how, trace] = process.argv.slice(2);
const { World, S } = await server.ssrLoadModule("/src/core/world.ts");
const { press } = await server.ssrLoadModule("/src/core/solve.ts");
for (const known of LEVELS) {
  // `dry`: with the water that dew gives, and no more. `slow`: five decisions a second.
  const level = how?.includes("dry")
    ? { ...known, drops: [], pots: known.pots.map((p) => ({ ...p, drops: 0 })) }
    : known;
  if (id && id !== "all" && level.id !== id) continue;
  const t = performance.now();
  const way = how?.includes("sugar")
    ? [...level.route, ...level.sugar].toSorted((a, b) => a[0] - b[0])
    : level.route;
  const r = solve(level, way, how?.includes("slow") ? { hold: 12 } : {});
  console.log(
    level.id,
    how ?? "",
    "moves" in r ? `${(r.moves.length * (how?.includes("slow") ? 0.2 : 0.1)).toFixed(0)} s` : r,
    `${((performance.now() - t) / 1000).toFixed(0)} s to find`,
  );
  if (trace && "moves" in r) {
    const world = new World(level);
    let line = "";
    for (const [i, m] of [...r.moves].entries()) {
      press(world, Number(m));
      for (let k = 0; k < (how?.includes("slow") ? 12 : 6); k++) world.step();
      line +=
        world.events
          .map((e) => e.kind)
          .filter((k) => k !== "drop" && k !== "land")
          .join(" ") + " ";
      world.events.length = 0;
      if (i % 4 === 3) {
        console.log(
          (i / 10).toFixed(1),
          world.state[S.x].toFixed(1),
          world.state[S.y].toFixed(1),
          "water",
          world.state[S.water].toFixed(1),
          line,
        );
        line = "";
      }
    }
  }
}
await server.close();
