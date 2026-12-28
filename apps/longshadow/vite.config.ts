import { wgsl } from "@vektor/shell/wgsl";
import { startPage } from "@vektor/shell/start";
import { defineConfig } from "vite-plus";

// They take minutes, so CI runs them in .github/workflows/longshadow.yml, beside ci.yml and its ten minutes.
const elsewhere = process.env["CI"] && !process.env["LONGSHADOW"];

export default defineConfig({
  // Relative, so the landing page can serve the game from /longshadow/play/.
  base: "./",
  plugins: [startPage(), wgsl()],
  worker: { format: "es", plugins: () => [wgsl()] },
  build: { target: "es2023", assetsInlineLimit: 0 },
  // Some tests build a whole level or drive for a minute, and CI runs them beside the Rust ones.
  test: {
    testTimeout: 30_000,
    ...(elsewhere && { exclude: ["**"], passWithNoTests: true }),
  },
  server: { proxy: { "/ws": { target: "ws://127.0.0.1:8080", ws: true } } },
});
