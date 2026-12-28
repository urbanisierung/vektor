import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [startPage()],
  // Relative, so the landing page can serve the game from /tag/play/.
  base: "./",
  build: { target: "es2023", assetsInlineLimit: 0 },
  // Some tests build a whole level or drive for a minute, and CI runs them beside the Rust ones.
  test: { testTimeout: 30_000 },
  server: { proxy: { "/ws": { target: "ws://127.0.0.1:8080", ws: true } } },
});
