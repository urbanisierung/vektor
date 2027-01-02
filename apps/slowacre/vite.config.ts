import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Relative, so the landing page can serve the game from /slowacre/play/.
  base: "./",
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    outDir: process.env["OUT"] ?? "dist",
    emptyOutDir: true,
  },
  // The shaders stay as they are written: the engine's land cuts pieces out of its own by their layout.
  plugins: [startPage()],
});
