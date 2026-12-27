import type { APIRoute } from "astro";
import { docs, markdownOf } from "../../lib/docs";
import { PACKAGE, REPOSITORY, SITE } from "../../lib/engine";

/** https://llmstxt.org: what there is to read, one line each. */
export const GET: APIRoute = async () => {
  const pages = await docs();
  const line = (page: (typeof pages)[number]): string =>
    `- [${page.title}](${SITE}${markdownOf(page.slug)}): ${page.summary}`;
  const readme = pages.find(({ slug }) => slug === "start");
  const text = [
    `# Vektor (${PACKAGE})`,
    `> ${readme?.summary ?? ""}`,
    "## Docs",
    pages.map(line).join("\n"),
    "## Everything at once",
    `- [All docs in one file](${SITE}/engine/llms-full.txt): the pages above, one after the other`,
    `- [A whole scene](${SITE}/engine/scene.txt): the source of the picture at the top of ${SITE}/engine/`,
    "## Source",
    `- [Repository](${REPOSITORY}): the engine is in packages/engine, and the games that use it are in apps`,
  ].join("\n\n");
  return new Response(`${text}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
