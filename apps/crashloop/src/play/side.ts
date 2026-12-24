/** The panel at the right: the handbook or the phone, over the world or next to a terminal. */
import "./side.css";
import { el } from "../dom";

export type SideTab = "book" | "phone";

export interface Side {
  readonly open: SideTab | null;
  show(tab: SideTab | null): void;
}

export function createSide(
  root: HTMLElement,
  parts: Readonly<Record<SideTab, HTMLElement>>,
  out: { changed(tab: SideTab | null): void; close(): void },
): Side {
  const names: readonly (readonly [SideTab, string])[] = [
    ["book", "Handbook"],
    ["phone", "Phone"],
  ];
  let open: SideTab | null = null;
  const tabs = names.map(([tab, name]) => {
    const button = el("button", "", name);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.addEventListener("click", () => side.show(tab));
    return [tab, button] as const;
  });
  const close = el("button", "side-close", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  close.addEventListener("click", out.close);
  const list = el("div", "side-tabs", ...tabs.map(([, b]) => b), close);
  list.setAttribute("role", "tablist");
  const box = el("aside", "side", list, el("div", "side-body", parts.book, parts.phone));
  box.hidden = true;
  root.append(box);
  const touching = (): boolean => root.classList.contains("touching");
  // The pad takes a key on `window` for a hardware keyboard, also one of the on-screen keyboard.
  box.addEventListener("keydown", (event) => {
    if (touching() && (event.target as Element).matches("input, textarea")) event.stopPropagation();
  });
  /** A placeholder that names a key has other words for thumbs. */
  const words = (): void => {
    for (const input of box.querySelectorAll<HTMLInputElement>("input[data-touch]")) {
      input.dataset["keys"] ??= input.placeholder;
      input.placeholder = (touching() ? input.dataset["touch"] : input.dataset["keys"]) ?? "";
    }
  };
  const side: Side = {
    get open() {
      return open;
    },
    show(tab) {
      if (tab === open) return;
      open = tab;
      box.hidden = tab === null;
      root.classList.toggle("with-side", tab !== null);
      for (const [name, button] of tabs) button.setAttribute("aria-selected", String(name === tab));
      parts.book.hidden = tab !== "book";
      parts.phone.hidden = tab !== "phone";
      words();
      out.changed(tab);
    },
  };
  return side;
}
