import { configDefaults } from "vite-plus/test/config";
import { defineConfig } from "vite-plus";

// Playing all ten incidents takes too long for the CI job of every pull request: .github/workflows/crashloop.yml
// does it, and only when something that they depend on has changed.
const elsewhere = process.env["CI"] && !process.env["INCIDENTS"];

export default defineConfig({
  test: {
    // The original kubectl takes its time when CI runs everything at once.
    testTimeout: 60_000,
    ...(elsewhere && {
      exclude: [
        ...configDefaults.exclude,
        "src/packs/{ada,bruno,cleo}/**",
        "**/dario/play.test.ts",
        "src/recorded.test.ts",
      ],
    }),
  },
});
