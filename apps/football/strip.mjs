// Pictures of moves in a second, see src/squad/strip.ts:
//   node strip.mjs out.png "run&v=7&from=90,0"
//   node strip.mjs out.png "match&seed=3&who=9&ticks=700"
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";

const [out = "strip.png", query = "run"] = process.argv.slice(2);
const server = await createServer({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  logLevel: "error",
});
try {
  const { strip } = await server.ssrLoadModule("/src/squad/strip.ts");
  const params = new URLSearchParams(query);
  let sim = null;
  if (params.has("match")) {
    const { loadSim } = await server.ssrLoadModule("@vektor/shell");
    const { LAYOUT } = await server.ssrLoadModule("@vektor/football-wasm");
    const file = new URL("../../packages/football-wasm/dist/sim.wasm", import.meta.url);
    sim = await loadSim(await readFile(file), LAYOUT);
  }
  await writeFile(out, strip(params, sim));
} finally {
  await server.close();
}
