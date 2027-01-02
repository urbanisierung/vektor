import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packed, SIDE } from "@vektor/newyork/pack";
import { startPage } from "@vektor/shell/start";
import { defineConfig, type Plugin } from "vite-plus";

/** Files of the places beside New York, each as `cities/<id>/`. */
const PLACES = [
  "karlsruhe",
  "allgaeu",
  "dolomites",
  "venice",
  "montblanc",
  "costabrava",
  "barcelona",
  "como",
  "cinqueterre",
  "latium",
  "jungfrau",
  "matterhorn",
  "riviera",
  "loreley",
  "cologne",
  "amsterdam",
  "iledefrance",
  "etretat",
  "montsaintmichel",
];
const from = (id: string) =>
  fileURLToPath(new URL(`../../packages/cities/data/${id}`, import.meta.url));
/** Four tiles in one, `packages/newyork/src/pack.ts` says why. */
const pack = async (id: string, name: string): Promise<Uint8Array> => {
  const [column, row] = name.split(/[_.]/).map(Number) as [number, number];
  const parts = Array.from({ length: SIDE * SIDE }, (_, i) =>
    readFile(
      join(
        from(id),
        "tiles",
        `${column * SIDE + (i % SIDE)}_${row * SIDE + Math.floor(i / SIDE)}.bin`,
      ),
    ),
  );
  return packed(await Promise.all(parts));
};
const copy = async (id: string, to: string): Promise<void> => {
  await cp(from(id), to, { recursive: true, filter: (path) => !path.endsWith("tiles") });
  await mkdir(join(to, "tiles"), { recursive: true });
  for (const tile of await readdir(join(from(id), "tiles"))) {
    const [column, row] = tile.split(/[_.]/).map(Number) as [number, number];
    if (column % SIDE || row % SIDE) continue;
    const name = `${column / SIDE}_${row / SIDE}.pack`;
    await writeFile(join(to, "tiles", name), await pack(id, name));
  }
};
const places = (): Plugin => {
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
          const file = path.endsWith(".pack")
            ? pack(id, path.slice(path.lastIndexOf("/") + 1))
            : readFile(join(from(id), path));
          file.then((bytes) => response.end(bytes), next);
        });
    },
    closeBundle: async () => {
      await Promise.all(PLACES.map((id) => copy(id, join(to, id))));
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
