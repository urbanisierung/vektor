import { cp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { startPage } from "@vektor/shell/start";
import { defineConfig, type Plugin } from "vite-plus";

/** Files of the places beside New York, each as `cities/<id>/`. */
const PLACES = ["karlsruhe", "allgaeu", "dolomites", "venice"];
const places = (): Plugin => {
  const from = (id: string) =>
    fileURLToPath(new URL(`../../packages/cities/data/${id}`, import.meta.url));
  let to = "";
  return {
    name: "places",
    configResolved(config) {
      to = join(config.root, config.build.outDir, "cities");
    },
    configureServer(server) {
      for (const id of PLACES)
        server.middlewares.use(`/cities/${id}`, (request, response, next) => {
          const path = new URL(request.url ?? "/", "http://here").pathname;
          readFile(join(from(id), path)).then((bytes) => response.end(bytes), next);
        });
    },
    closeBundle: async () => {
      await Promise.all(PLACES.map((id) => cp(from(id), join(to, id), { recursive: true })));
    },
  };
};

export default defineConfig({
  plugins: [startPage(), places()],
  // Relative, so the landing page can serve the game from /hudson/play/.
  base: "./",
  // The city's files, fetched as they come into sight.
  publicDir: "../../packages/newyork/data",
  build: { target: "es2023", assetsInlineLimit: 0 },
  worker: { format: "es" },
  test: { testTimeout: 30_000 },
});
