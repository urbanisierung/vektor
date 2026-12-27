import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";

/** The engine's docs live in its package, so that they are on this site and in what npm installs. */
export const collections = {
  engine: defineCollection({
    loader: glob({
      base: "../../packages/engine",
      pattern: ["README.md", "AGENTS.md", "docs/*.md"],
      generateId: ({ entry }) => entry,
    }),
  }),
};
