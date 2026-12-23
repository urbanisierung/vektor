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
});
