import { defineConfig } from "vite-plus";
import { wgsl } from "./wgsl.mjs";

export default defineConfig({
  // What goes to npm. Inside the repository the games take the source, so nothing here has to be built for them.
  pack: {
    entry: ["src/index.ts", "src/meshes.ts", "src/surfaces.ts", "src/loop.ts", "src/models.ts"],
    platform: "browser",
    target: "es2023",
    dts: true,
    plugins: [wgsl()],
  },
});
