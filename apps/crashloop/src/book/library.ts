/** Which of the collected pages are listed, and in what order. */
import type { Page } from "@vektor/incidents";

export function matches(page: Page, query: string): boolean {
  const all = [page.title, page.book, ...page.skills, page.text].join("\n").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
}

/** Suggested pages first, then book by book. `collected` is in the order of finding. */
export function listing(
  collected: readonly Page[],
  by: {
    readonly query?: string;
    readonly tab?: string | null;
    readonly suggested?: ReadonlySet<string>;
  },
): Page[] {
  const books = [...new Set(collected.map((page) => page.book))];
  const rank = (page: Page): number => (by.suggested?.has(page.id) ? -1 : books.indexOf(page.book));
  return collected
    .filter((page) => (!by.tab || page.book === by.tab) && matches(page, by.query ?? ""))
    .toSorted((a, b) => rank(a) - rank(b));
}
