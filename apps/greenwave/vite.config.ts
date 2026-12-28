import { cp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { startPage } from "@vektor/shell/start";
import { defineConfig, type Plugin } from "vite-plus";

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
    closeBundle: () => cp(from, to, { recursive: true }),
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
