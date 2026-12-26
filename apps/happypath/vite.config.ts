import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /happypath/play/.
  base: "./",
  build: { target: "es2023", assetsInlineLimit: 0 },
  test: { environment: "happy-dom" },
});
