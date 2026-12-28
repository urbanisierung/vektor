import { readFile } from "node:fs/promises";
import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /crashloop/play/.
  base: "./",
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
  // The cluster's worker loads kubectl's loader in a chunk of its own.
  worker: { format: "es" },
  // Some tests walk through the whole building, and CI runs them beside the Rust ones.
  test: { testTimeout: 30_000 },
  plugins: [
    startPage(),
    {
      // The menu and the site link to it.
      name: "licences",
      async generateBundle() {
        const source = await readFile(
          new URL("../../packages/kubectl/dist/LICENSES.txt", import.meta.url),
        );
        this.emitFile({ type: "asset", fileName: "LICENSES.txt", source });
      },
    },
    {
      // Shaders travel as text: leave out comments and indentation.
      name: "short-wgsl",
      enforce: "pre",
      apply: "build",
      async load(id) {
        if (!id.endsWith(".wgsl?raw")) return null;
        const code = await readFile(id.slice(0, -"?raw".length), "utf8");
        const short = code
          .replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")
          .replaceAll(/^\s+|[ \t]+$/gm, "");
        return `export default ${JSON.stringify(short)}`;
      },
    },
  ],
});
