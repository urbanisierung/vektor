import { defineConfig } from "vite-plus";

// They take minutes, so they run in .github/workflows/crashloop.yml, and only when needed.
const elsewhere = process.env["CI"] && !process.env["INCIDENTS"];

export default defineConfig({
  test: {
    // The original kubectl takes its time when CI runs everything at once.
    testTimeout: 60_000,
    ...(elsewhere && { exclude: ["**"], passWithNoTests: true }),
  },
});
