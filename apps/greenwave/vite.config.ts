import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /greenwave/play/.
  base: "./",
  // The city's files, fetched as they come into sight.
  publicDir: "../../packages/newyork/data",
  build: { target: "es2023", assetsInlineLimit: 0 },
  worker: { format: "es" },
  test: { testTimeout: 30_000 },
});
