import { readdirSync } from "node:fs";
import { cp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { startPage } from "@vektor/shell/start";
import { defineConfig, type Plugin } from "vite-plus";

/** Those raced through, a folder each. `packages/cities/data` has more: whole landscapes that only Hudson flies over. */
const RACED = readdirSync(new URL("src/cities", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "new-york")
  .map(({ name }) => name);
/** The other cities' files beside New York's, as `cities/<id>/`. */
const cities = (): Plugin => {
  const from = fileURLToPath(new URL("../../packages/cities/data", import.meta.url));
  let to = "";
  return {
    name: "cities",
    configResolved(config) {
      to = join(config.root, config.build.outDir, "cities");
    },
    configureServer(server) {
      server.middlewares.use("/cities", (request, response, next) => {
        const path = new URL(request.url ?? "/", "http://here").pathname;
        readFile(join(from, path)).then((bytes) => response.end(bytes), next);
      });
    },
    async closeBundle() {
      await cp(join(from, "LICENSE.txt"), join(to, "LICENSE.txt"));
      for (const id of RACED) await cp(join(from, id), join(to, id), { recursive: true });
    },
  };
};

export default defineConfig({
  // Relative, so the landing page can serve the game from /greenwave/play/.
  base: "./",
  // The city's files, fetched as they come into sight.
  publicDir: "../../packages/newyork/data",
  plugins: [startPage(), cities()],
  build: { target: "es2023", assetsInlineLimit: 0 },
  worker: { format: "es" },
  test: { testTimeout: 30_000 },
});
