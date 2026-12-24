/** The player's ring binder: the handbook pages found in the building. */
import type { Page, PageId } from "@vektor/incidents";
import { el } from "../dom";
import type { SoundName } from "../sound/names";
import type { Content } from "../story/content";
import { listing } from "./library";
import { type Block, type Inline, looksLikeCommand, parseMarkdown } from "./markdown";
import "./book.css";

export interface Book {
  readonly element: HTMLElement;
  /** Adds pages found in the building; opens the first when `show`. Known ones are ignored. Returns the new ones. */
  add(pages: readonly PageId[], show?: boolean): PageId[];
  readonly pages: readonly PageId[];
  open(page: PageId): void;
  /** Pages that help with these skills come first in the list, quietly marked "might help". */
  suggest(pages: readonly PageId[]): void;
}

const COPIED = [
  "Copied. Senior engineers do this too.",
  "Copied. Nobody types that by hand twice.",
  "Copied. Now read it before you press Enter.",
  "Copied. This counts as research.",
  "Copied. Kevin would have retyped it, wrongly.",
];
/** Colours of the index tabs, all light enough for dark ink. */
const TABS = ["#f2b84b", "#8fd0a4", "#f29a8a", "#9cc3ee", "#d3b1e8", "#e6d96a", "#7fd1cc"];

const button = (className: string, ...children: (Node | string)[]): HTMLButtonElement => {
  const node = el("button", className, ...children);
  node.type = "button";
  return node;
};

export function createBook(
  content: Content,
  out: { sound(name: SoundName): void; copied(command: string): void },
): Book {
  const collected: Page[] = [];
  const books = [...new Set([...content.pages.values()].map((page) => page.book))];
  const colourOf = (book: string): string => TABS[books.indexOf(book) % TABS.length] ?? "#ddd";
  let suggested: ReadonlySet<PageId> = new Set();
  let tab: string | null = null;
  let current: Page | null = null;
  let copies = 0;
  let feedbackTimer: ReturnType<typeof setTimeout> | undefined;

  const count = el("span", "book-count");
  const tabs = el("nav", "book-tabs");
  tabs.setAttribute("aria-label", "Books");
  const search = el("input", "book-search");
  search.type = "search";
  search.placeholder = "Search the binder   /";
  search.setAttribute("aria-label", "Search the pages");
  search.dataset["touch"] = "Search the binder";
  const results = el("div", "book-results");
  const index = el("div", "book-index", search, results);
  const sheet = el("article", "book-sheet");
  const paper = el("div", "book-paper", index, sheet);
  paper.tabIndex = -1;
  const feedback = el("p", "book-feedback");
  feedback.setAttribute("role", "status");
  const rings = el("div", "book-rings", el("i"), el("i"), el("i"));
  rings.setAttribute("aria-hidden", "true");
  const stain = el("div", "book-stain");
  stain.setAttribute("aria-hidden", "true");
  const element = el(
    "section",
    "book",
    el("header", "book-cover", el("h2", "book-label", "The On-Call Binder"), count),
    tabs,
    el("div", "book-binder", paper, stain, rings, feedback),
  );
  element.setAttribute("aria-label", "Handbook");

  const copy = (command: string): void => {
    const clean = command.replace(/^\$\s+/gm, "");
    // Without the clipboard the caller still gets the command.
    void navigator.clipboard?.writeText(clean).catch(() => {});
    out.copied(clean);
    out.sound("button");
    feedback.textContent = COPIED[copies++ % COPIED.length] ?? "";
    feedback.classList.add("book-feedback-on");
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => feedback.classList.remove("book-feedback-on"), 2600);
  };

  const asCopy = <Node extends HTMLElement>(node: Node, text: string): Node => {
    node.title = "Copy";
    node.setAttribute("aria-label", `Copy: ${text}`);
    node.addEventListener("click", () => copy(text));
    return node;
  };

  const fence = (text: string): HTMLElement =>
    asCopy(button("book-fence", el("code", "", text)), text);

  // Not a <button>: that cannot break over lines inside a sentence.
  const command = (text: string): HTMLElement => {
    const node = asCopy(el("span", "book-command", el("code", "", text)), text);
    node.setAttribute("role", "button");
    node.tabIndex = 0;
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      copy(text);
    });
    return node;
  };

  const inline = (parts: readonly Inline[]): (Node | string)[] =>
    parts.map((part) => {
      if ("text" in part) {
        if (part.type === "text") return part.text;
        return looksLikeCommand(part.text) ? command(part.text) : el("code", "", part.text);
      }
      if (part.type === "bold") return el("strong", "", ...inline(part.children));
      if (part.type === "italic") return el("em", "", ...inline(part.children));
      return el("span", "book-link", ...inline(part.children));
    });

  const block = (part: Block): HTMLElement => {
    switch (part.type) {
      case "heading":
        return el(part.level <= 2 ? "h4" : "h5", "", ...inline(part.inlines));
      case "paragraph":
        return el("p", "", ...inline(part.inlines));
      case "code":
        return fence(part.text);
      case "list": {
        const list = el(part.ordered ? "ol" : "ul");
        if (list instanceof HTMLOListElement) list.start = part.start;
        list.append(...part.items.map((item) => el("li", "", ...inline(item))));
        return list;
      }
      case "table": {
        const row = (cell: "td" | "th", cells: readonly (readonly Inline[])[]) =>
          el("tr", "", ...cells.map((parts) => el(cell, "", ...inline(parts))));
        return el(
          "div",
          "book-table",
          el(
            "table",
            "",
            el("thead", "", row("th", part.header)),
            el("tbody", "", ...part.rows.map((cells) => row("td", cells))),
          ),
        );
      }
    }
  };

  const shownList = (): Page[] => listing(collected, { tab, suggested, query: search.value });

  const renderCount = (): void => {
    count.textContent = `${collected.length} of ${content.pages.size} collected`;
  };

  const renderTabs = (): void => {
    const own = books.filter((book) => collected.some((page) => page.book === book));
    const focused = [...tabs.children].indexOf(document.activeElement as Element);
    tabs.replaceChildren(
      ...(own.length ? [null, ...own] : []).map((book) => {
        const node = button("book-tab", book ?? "All");
        node.title = book ?? "All books";
        node.style.setProperty("--tab", book ? colourOf(book) : "#f3ecdc");
        node.setAttribute("aria-pressed", String(tab === book));
        node.addEventListener("click", () => {
          tab = book;
          current = null;
          out.sound("page-turn");
          renderTabs();
          render();
        });
        return node;
      }),
    );
    (tabs.children[focused] as HTMLElement | undefined)?.focus();
  };

  const entry = (page: Page): HTMLElement => {
    const node = button(
      "book-entry",
      el("span", "book-entry-title", page.title),
      el("span", "book-entry-book", page.book),
    );
    node.style.setProperty("--tab", colourOf(page.book));
    if (suggested.has(page.id)) node.append(el("span", "book-might", "might help"));
    node.addEventListener("click", () => turnTo(page));
    return el("li", "", node);
  };

  const empty = (): HTMLElement =>
    el(
      "div",
      "book-empty",
      el("h3", "", collected.length ? "Not in this binder" : "Two rings. No pages."),
      el(
        "p",
        "",
        collected.length
          ? "No page has all of these words. Try fewer words, or find more pages."
          : "Somebody lent out every handbook in 2022 and wrote down nothing, as is tradition.",
      ),
      el(
        "p",
        "",
        "Look at shelves. Look at desks. Look at whatever is holding the server room door open.",
      ),
    );

  const renderPage = (page: Page): void => {
    const list = shownList();
    const order = list.includes(page) ? list : listing(collected, { suggested });
    const at = order.indexOf(page);
    const step = (by: -1 | 1, label: string): HTMLButtonElement => {
      const node = button("book-step", label);
      const next = order[at + by];
      node.disabled = !next;
      node.dataset["step"] = String(by);
      if (next) node.addEventListener("click", () => turnTo(next));
      return node;
    };
    const back = button("book-back", "← Contents");
    back.addEventListener("click", () => {
      current = null;
      render();
      // On a phone the focus would raise the keyboard over the list.
      if (element.closest(".touching")) paper.focus({ preventScroll: true });
      else search.focus();
    });
    const kicker = el("p", "book-kicker", page.book);
    kicker.style.setProperty("--tab", colourOf(page.book));
    sheet.replaceChildren(
      back,
      kicker,
      el("h3", "", page.title),
      el("p", "book-skills", ...page.skills.map((skill) => el("span", "", skill))),
      el("div", "book-text", ...parseMarkdown(page.text).map(block)),
      el(
        "footer",
        "book-footer",
        step(-1, "← Previous"),
        el("span", "", `${at + 1} / ${order.length}`),
        step(1, "Next →"),
      ),
    );
  };

  const render = (): void => {
    index.hidden = current !== null;
    sheet.hidden = current === null;
    if (current) return renderPage(current);
    const list = shownList();
    results.replaceChildren(list.length ? el("ul", "book-list", ...list.map(entry)) : empty());
    search.hidden = collected.length === 0;
  };

  function turnTo(page: Page, sound = true): void {
    const focused = document.activeElement;
    const stepped = focused instanceof HTMLElement ? focused.dataset["step"] : undefined;
    const inside = element.contains(focused);
    current = page;
    if (sound) out.sound("page-turn");
    render();
    paper.scrollTop = 0;
    // Keyboard readers stay where they were: on "Next", or at the top of the new page.
    if (inside) {
      const same = stepped && sheet.querySelector<HTMLButtonElement>(`[data-step="${stepped}"]`);
      if (same && !same.disabled) same.focus({ preventScroll: true });
      else paper.focus({ preventScroll: true });
    }
  }

  search.addEventListener("input", render);
  search.addEventListener("keydown", (event) => {
    const first = shownList()[0];
    if (event.key === "Enter" && first) turnTo(first);
  });
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!element.isConnected || !element.checkVisibility({ visibilityProperty: true })) return;
    const focused = document.activeElement;
    if (
      focused instanceof HTMLElement &&
      (focused.isContentEditable || focused.matches("input, textarea, select"))
    )
      return;
    if (event.key === "/") {
      event.preventDefault();
      current = null;
      render();
      search.focus();
    } else if (current && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      sheet
        .querySelector<HTMLButtonElement>(`[data-step="${event.key === "ArrowLeft" ? -1 : 1}"]`)
        ?.click();
    }
  });

  renderCount();
  render();

  return {
    element,
    get pages() {
      return collected.map((page) => page.id);
    },
    add(ids, show = false) {
      const added: PageId[] = [];
      for (const id of ids) {
        const page = content.pages.get(id);
        if (!page || collected.includes(page)) continue;
        collected.push(page);
        added.push(id);
      }
      if (added.length) {
        out.sound("page-taken");
        renderCount();
        renderTabs();
        render();
      }
      const first = show
        ? collected.find((page) => page.id === ids.find((id) => content.pages.has(id)))
        : undefined;
      if (first) turnTo(first, !added.length);
      return added;
    },
    open(id) {
      const page = collected.find((known) => known.id === id);
      if (page) turnTo(page);
    },
    suggest(ids) {
      if (ids.length === suggested.size && ids.every((id) => suggested.has(id))) return;
      suggested = new Set(ids);
      render();
    },
  };
}
