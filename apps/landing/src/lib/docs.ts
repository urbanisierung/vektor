import { getCollection } from "astro:content";
import { describe, type Doc, relink, SITE, slugOf } from "./engine";
import { root } from "./game";

const base = root(import.meta.env.BASE_URL);
export const pageOf = (slug: string): string => `${base}engine/docs/${slug}/`;
export const markdownOf = (slug: string): string => `${base}engine/docs/${slug}.md`;

export interface DocPage extends Doc {
  html: string;
  headings: readonly { depth: number; slug: string; text: string }[];
}

/** README first, then AGENTS.md, then the guides in the order in which the README links to them. */
export async function docs(): Promise<readonly DocPage[]> {
  const entries = await getCollection("engine");
  const slugs = new Set(entries.map((entry) => slugOf(entry.id)));
  const readme = entries.find((entry) => slugOf(entry.id) === "start")?.body ?? "";
  const place = (id: string): number => {
    const slug = slugOf(id);
    if (slug === "start") return -2;
    if (slug === "agents") return -1;
    const at = readme.indexOf(`${id.replace(/^docs\//, "docs/")}`);
    return at < 0 ? Infinity : at;
  };
  return entries
    .toSorted((a, b) => place(a.id) - place(b.id) || a.id.localeCompare(b.id))
    .map((entry) => {
      const body = entry.body ?? "";
      const absolute = (slug: string): string => SITE + markdownOf(slug);
      return {
        ...describe(body),
        slug: slugOf(entry.id),
        body: relink(body, entry.id, slugs, absolute),
        html: relink(entry.rendered?.html ?? "", entry.id, slugs, pageOf),
        headings: (entry.rendered?.metadata?.["headings"] ?? []) as DocPage["headings"],
      };
    });
}
