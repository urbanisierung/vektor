import react from "@astrojs/react";
import cascivo from "@cascivo/astro";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  // React islands render cascivo; @cascivo/astro injects the layer order, theme and theme script.
  integrations: [
    react(),
    cascivo({
      theme: "@cascivo/themes/dark.css",
      themeScript: { defaultTheme: "dark" },
      layers:
        "@layer vendor, cascivo.reset, cascivo.base, cascivo.tokens, cascivo.component, cascivo.platform, cascivo.theme, cascivo.blocks, cascivo.deck9, cascivo.override;",
    }),
  ],
});
