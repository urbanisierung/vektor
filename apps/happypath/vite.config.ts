import { startPage } from "@vektor/shell/start";
import { wgsl } from "@vektor/shell/wgsl";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /happypath/play/.
  base: "./",
  plugins: [startPage(), wgsl()],
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
  test: { environment: "happy-dom" },
});
