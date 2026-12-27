import { defineConfig } from "vite-plus";

export default defineConfig({
  // Growing whole trees takes a second alone, and several where CI runs the tests of all packages at once.
  test: { testTimeout: 30_000 },
});
