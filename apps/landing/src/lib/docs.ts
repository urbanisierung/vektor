import { getCollection } from "astro:content";
import { describe, type Doc, NOT_YET, PUBLISHED, relink, SITE, slugOf } from "./engine";
import { root } from "./game";

const base = root(import.meta.env.BASE_URL);
export const pageOf = (slug: string): string => `${base}engine/docs/${slug}/`;
export const markdownOf = (slug: string): string => `${base}engine/docs/${slug}.md`;
const absoluteOf = (slug: string): string => SITE + markdownOf(slug);

/** What is used of an entry: the generated types are not there when CI checks the types. */
interface Entry {
  id: string;
  body?: string;
  rendered?: { html: string; metadata?: Record<string, unknown> };
}

export interface DocPage extends Doc {
  html: string;
  headings: readonly { depth: number; slug: string; text: string }[];
}

/** Until the package is out, the two files that name it for installing begin with that. */
const noted = (slug: string, body: string): string =>
  PUBLISHED || (slug !== "start" && slug !== "agents")
    ? body
    : body.replace(/^(# .+)$/m, `$1\n\n> ${NOT_YET}`);

/** README first, then AGENTS.md, then the guides in the order in which the README links to them. */
export async function docs(): Promise<readonly DocPage[]> {
  const entries: readonly Entry[] = await getCollection("engine");
  const slugs = new Set(entries.map((entry) => slugOf(entry.id)));
  const readme = entries.find((entry) => slugOf(entry.id) === "start")?.body ?? "";
  const place = (id: string): number => {
    const slug = slugOf(id);
    if (slug === "start") return -2;
    if (slug === "agents") return -1;
    const at = readme.indexOf(id);
    return at < 0 ? Infinity : at;
  };
  return entries
    .toSorted((a, b) => place(a.id) - place(b.id) || a.id.localeCompare(b.id))
    .map((entry) => {
      const body = entry.body ?? "";
      return {
        ...describe(body),
        slug: slugOf(entry.id),
        body: noted(slugOf(entry.id), relink(body, entry.id, slugs, absoluteOf)),
        html: relink(entry.rendered?.html ?? "", entry.id, slugs, pageOf),
        headings: (entry.rendered?.metadata?.["headings"] ?? []) as DocPage["headings"],
      };
    });
}
