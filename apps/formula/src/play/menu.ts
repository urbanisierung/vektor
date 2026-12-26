/** The menu as plain DOM. What is on it and what a press does comes from `flow.ts`. */
import type { Step } from "./learn";
import type { Nav } from "./types";
import "./menu.css";

/** With `ok` a button, with `step` a choice, with `text` only to read. */
export interface Item {
  label: string;
  value?: string;
  hint?: string;
  swatch?: string;
  /** A heading above it. */
  group?: string;
  primary?: boolean;
  text?: boolean;
  ok?(): void;
  step?(by: number): void;
}

export interface Table {
  head: string[];
  rows: { cells: string[]; own: boolean }[];
}

export interface Screen {
  id: string;
  title: string;
  kicker?: string;
  lines?: string[];
  table?: Table;
  trophy?: boolean;
  items: Item[];
  back?(): void;
}

export interface Card extends Step {
  at: number;
  of: number;
  next(): void;
}

export interface MenuView {
  show(screen: Screen, focus: number, press: (index: number, nav: Nav) => void): void;
  hide(): void;
  scroll(by: number): void;
  /** A step of the lesson over the road, or none. */
  lesson(card: Card | null): void;
  toast(text: string | null): void;
}

const el = (tag: string, className = "", ...children: (Node | string)[]): HTMLElement => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
/** Not focusable by the browser: the focus is flow's, and Enter must not press twice. */
const button = (className: string, press: () => void, ...children: (Node | string)[]) => {
  const node = el("button", className, ...children) as HTMLButtonElement;
  node.type = "button";
  node.tabIndex = -1;
  node.addEventListener("pointerdown", (e) => e.preventDefault());
  node.addEventListener("click", press);
  return node;
};
const swatch = (colour: string): HTMLElement => {
  const dot = el("i", "ps-swatch");
  dot.style.background = colour;
  return dot;
};

const device = (): "keys" | "pad" | "touch" => {
  if (navigator.getGamepads?.().some(Boolean)) return "pad";
  return matchMedia("(pointer: coarse)").matches ? "touch" : "keys";
};

export function createMenu(root: HTMLElement, textSize: () => number): MenuView {
  const menu = el("div", "ps-menu");
  menu.setAttribute("role", "dialog");
  menu.hidden = true;
  const card = el("div", "ps-lesson");
  card.hidden = true;
  const note = el("div", "ps-toast");
  note.setAttribute("role", "status");
  note.hidden = true;
  root.append(menu, card, note);
  let shown = "";
  let body: HTMLElement | null = null;
  let next: (() => void) | null = null;
  // On the road the keys drive; Enter alone turns the lesson's page.
  addEventListener("keydown", (e) => {
    if (e.code !== "Enter" || e.repeat || !next) return;
    e.preventDefault();
    next();
  });

  const row = (item: Item, index: number, press: (index: number, nav: Nav) => void) => {
    const label = el("span", "ps-label", item.label);
    if (item.hint) label.append(el("small", "", item.hint));
    if (item.text) return el("p", "ps-text", item.label);
    if (!item.step) {
      return button(item.primary ? "ps-row ps-primary" : "ps-row", () => press(index, "ok"), label);
    }
    const value = el("span", "ps-value", item.value ?? "");
    if (item.swatch) value.prepend(swatch(item.swatch));
    const less = button("ps-arrow", () => press(index, "left"), "\u2039");
    less.setAttribute("aria-label", `${item.label}: previous`);
    const more = button("ps-arrow", () => press(index, "right"), "\u203a");
    more.setAttribute("aria-label", `${item.label}: next`);
    return el("div", "ps-row ps-pick", label, less, value, more);
  };

  const table = ({ head, rows }: Table): HTMLElement => {
    const tr = (tag: string, cells: string[]) =>
      el("tr", "", ...cells.map((text) => el(tag, "", text)));
    const lines = rows.map(({ cells, own }) => {
      const line = tr("td", cells);
      if (own) line.className = "ps-own";
      return line;
    });
    return el("table", "", el("thead", "", tr("th", head)), el("tbody", "", ...lines));
  };

  return {
    show(screen, focus, press) {
      const top = screen.id === shown ? (body?.scrollTop ?? 0) : 0;
      const header = el("header", "", el("h1", "", screen.title));
      if (screen.kicker) header.prepend(el("p", "ps-kicker", screen.kicker));
      body = el("div", "ps-body");
      if (screen.trophy) body.append(el("div", "ps-trophy"));
      for (const line of screen.lines ?? []) body.append(el("p", "ps-line", line));
      if (screen.table) body.append(table(screen.table));
      let focused: HTMLElement | null = null;
      screen.items.forEach((item, i) => {
        if (item.group) body!.append(el("h2", "", item.group));
        const node = row(item, i, press);
        if (i === focus) {
          node.classList.add("ps-focus");
          node.setAttribute("aria-current", "true");
          focused = node;
        }
        body!.append(node);
      });
      for (const node of [menu, card, note]) node.style.setProperty("--text", String(textSize()));
      menu.dataset.screen = screen.id;
      menu.setAttribute("aria-label", screen.title);
      menu.replaceChildren(el("section", "ps-panel", header, body));
      menu.hidden = false;
      body.scrollTop = top;
      // A new page begins at its top, though its only button may be far below.
      if (screen.id === shown || !screen.table)
        (focused as HTMLElement | null)?.scrollIntoView({ block: "nearest" });
      shown = screen.id;
    },
    hide() {
      menu.hidden = true;
      shown = "";
    },
    scroll(by) {
      body?.scrollBy({ top: by * 120 });
    },
    lesson(step) {
      card.style.setProperty("--text", String(textSize()));
      card.hidden = !step;
      next = step?.next ?? null;
      if (!step) return;
      card.replaceChildren(
        el("p", "ps-kicker", `How to drive ${step.at + 1} / ${step.of}`),
        el("h2", "", step.title),
        el("p", "", step[device()]),
        button("ps-row ps-primary", step.next, step.at + 1 < step.of ? "Next" : "Done"),
      );
    },
    toast(text) {
      note.hidden = text === null;
      note.textContent = text;
    },
  };
}
