import { wgsl } from "@vektor/shell/wgsl";
import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /keeplight/play/.
  base: "./",
  plugins: [startPage(), wgsl()],
  // The sea test computes for 1.5 s alone, and for 9 s when all packages are tested at once in CI.
  test: { testTimeout: 30_000 },
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
});
