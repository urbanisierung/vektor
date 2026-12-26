import { configDefaults } from "vite-plus/test/config";
import { defineConfig } from "vite-plus";

// As with the incidents: playing all problems runs in .github/workflows/crashloop.yml.
const elsewhere = process.env["CI"] && !process.env["INCIDENTS"];

export default defineConfig({
  build: {
    ssr: "src/arena.ts",
    target: "node22",
    // One file: Node cannot load the TypeScript of the other packages.
    rollupOptions: { output: { codeSplitting: false } },
  },
  ssr: { noExternal: true },
  test: {
    testTimeout: 120_000,
    ...(elsewhere && { exclude: [...configDefaults.exclude, "src/all.test.ts"] }),
  },
});
