import react from "@astrojs/react";
import cascivo from "@cascivo/astro";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  // The engine's docs: colours from styles/engine.css, so that they go with the light of the page.
  markdown: { shikiConfig: { theme: "css-variables" } },
  // React islands render cascivo; @cascivo/astro injects the layer order, theme and theme script.
  integrations: [
    react(),
    cascivo({
      theme: "@cascivo/themes/dark.css",
      // Each page sets its own data-theme; there is no switch and nothing stored.
      themeScript: false,
      layers:
        "@layer vendor, cascivo.reset, cascivo.base, cascivo.tokens, cascivo.component, cascivo.platform, cascivo.theme, cascivo.blocks, cascivo.vektor, cascivo.override;",
    }),
  ],
});
