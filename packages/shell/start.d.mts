/** What stands in the page before its scripts are there. */
export const MARKUP: string;
export const STYLE: string;
interface Tag {
  tag: string;
  attrs?: Record<string, string>;
  children: string;
  injectTo: "head" | "body-prepend";
}

/** Puts the loading strip with its stop into a game's page, so that both are there while the scripts still load. Not typed as Vite does: that would bring the types of Node into every game. */
export function startPage(): { name: string; transformIndexHtml(): Tag[] };
