import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [startPage()],
  // Relative, so the landing page can serve the game from /hudson/play/.
  base: "./",
  // The city's files, fetched as they come into sight.
  publicDir: "../../packages/newyork/data",
  build: { target: "es2023", assetsInlineLimit: 0 },
  worker: { format: "es" },
  test: { testTimeout: 30_000 },
});
