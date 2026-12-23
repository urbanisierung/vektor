import { readFile } from "node:fs/promises";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /heist/play/.
  base: "./",
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
  server: { proxy: { "/ws": { target: "ws://127.0.0.1:8080", ws: true } } },
  plugins: [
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
