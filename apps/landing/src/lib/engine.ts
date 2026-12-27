/** What the engine's pages say about the package. Its docs are the Markdown files in packages/engine. */
export const NAME = "Vektorama";
export const PACKAGE = "vektorama";
/** Set to true in the change that follows the first release on npm: the install step changes with it. */
export const PUBLISHED = false;
/** Said wherever somebody could try to install it. */
export const NOT_YET = `${PACKAGE} is not on npm yet, so "npm install ${PACKAGE}" does not work today.`;
export const SITE = "https://vektor-deck9.pages.dev";
export const REPOSITORY = "https://github.com/urbanisierung/vektor";

/** The hours that have a still, and the light that the page takes on. */
export const LIGHTS = [
  { name: "noon", hour: 11 },
  { name: "evening", hour: 17.3 },
  { name: "night", hour: 21 },
] as const;
export type Light = (typeof LIGHTS)[number]["name"];

/** The page is by day, in the evening or at night, as the scene is. */
export const lightAt = (hour: number): Light =>
  hour < 6 || hour >= 18.3 ? "night" : hour < 7.5 || hour > 16.4 ? "evening" : "noon";

/** 17.3 is 17:18. */
export const clock = (hour: number): string => {
  const minutes = Math.round(hour * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

/** A file of the package's docs. */
export interface Doc {
  slug: string;
  title: string;
  summary: string;
  body: string;
}

/** The file's title and the paragraph under it; that is how each of them begins. */
export function describe(markdown: string): { title: string; summary: string } {
  const title = /^# (.+)$/m.exec(markdown)?.[1]?.trim() ?? "";
  const after = markdown.slice(markdown.indexOf(title) + title.length);
  const summary = after
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .find((part) => part && !/^[#<`|[-]/.test(part));
  return { title, summary: (summary ?? "").replace(/\s*\n\s*/g, " ") };
}

/** `docs/first-scene.md` of the package is `first-scene` here, its README `start`, its AGENTS.md `agents`. */
export const slugOf = (path: string): string => {
  const name = path.replace(/^(\.?\/)*/, "").replace(/\.md$/, "");
  if (name === "README") return "start";
  if (name === "AGENTS") return "agents";
  return name.replace(/^docs\//, "").toLowerCase();
};

/**
 * Turns the links between the package's files into links of this site: `to` makes an address from a slug. What is
 * neither a page nor a web address is a file of the repository.
 */
export function relink(
  text: string,
  from: string,
  slugs: ReadonlySet<string>,
  to: (slug: string) => string,
): string {
  const turn = (href: string): string => {
    if (/^([a-z]+:|#|\/)/i.test(href)) return href;
    const [path = "", hash] = href.split("#");
    const file = new URL(path, `file:///${from}`).pathname.slice(1);
    const slug = slugOf(file);
    const target =
      file.endsWith(".md") && slugs.has(slug)
        ? to(slug)
        : `${REPOSITORY}/blob/main/packages/engine/${file}`;
    return hash ? `${target}#${hash}` : target;
  };
  return text
    .replace(/(\]\()([^)\s]+)(\))/g, (_, a, href, b) => a + turn(href) + b)
    .replace(/(<a href=")([^"]+)(")/g, (_, a, href, b) => a + turn(href) + b);
}
