import { readFile } from "node:fs/promises";
import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /rugrailway/play/.
  base: "./",
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
  plugins: [
    startPage(),
    {
      name: "licenses",
      apply: "build",
      async generateBundle() {
        const source = await readFile(
          new URL("../../packages/physics/dist/LICENSES.txt", import.meta.url),
        );
        this.emitFile({ type: "asset", fileName: "LICENSES.txt", source });
      },
    },
    {
      // Shaders travel as text: leave out comments and indentation. The engine looks for one of the comments.
      name: "short-wgsl",
      enforce: "pre",
      apply: "build",
      async load(id) {
        if (!id.endsWith(".wgsl?raw")) return null;
        const code = await readFile(id.slice(0, -"?raw".length), "utf8");
        const short = code
          .replaceAll(/\/\*[\s\S]*?\*\/|\/\/(?! after_dark\.wgsl).*/g, "")
          .replaceAll(/^\s+|[ \t]+$/gm, "");
        return `export default ${JSON.stringify(short)}`;
      },
    },
  ],
});
