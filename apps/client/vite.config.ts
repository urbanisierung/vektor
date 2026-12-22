import { defineConfig } from "vite-plus";

export default defineConfig({
  build: { target: "es2023", assetsInlineLimit: 0 },
  server: { proxy: { "/ws": { target: "ws://127.0.0.1:8080", ws: true } } },
});
