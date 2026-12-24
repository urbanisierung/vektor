import { defineConfig } from "vite-plus";

export default defineConfig({
  // The original kubectl takes its time when CI runs everything at once.
  test: { testTimeout: 60_000 },
});
