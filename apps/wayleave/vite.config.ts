import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [startPage()],
  // Relative, so the landing page can serve the game from /wayleave/play/.
  base: "./",
  build: { target: "es2023", assetsInlineLimit: 0 },
  worker: { format: "es" },
  test: { testTimeout: 90_000 },
});
