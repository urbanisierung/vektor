import { wgsl } from "@vektor/shell/wgsl";
import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /kettlerun/play/.
  base: "./",
  plugins: [startPage(), wgsl()],
  // The solver computes for seconds alone, and for longer when all packages are tested at once in CI.
  test: { testTimeout: 60_000 },
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
});
