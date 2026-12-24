// @vitest-environment happy-dom
import { EXAMPLE } from "@vektor/incidents/example";
import { describe, expect, it, vi } from "vite-plus/test";
import { contentOf } from "../story/content";
import { createBook } from "./book";

const content = contentOf([EXAMPLE]);

const make = () => {
  document.body.replaceChildren();
  const root = document.createElement("div");
  root.id = "hud";
  const copied = vi.fn();
  const book = createBook(content, { sound() {}, copied });
  root.append(book.element);
  document.body.append(root);
  book.add([...content.pages.keys()]);
  return { root, book, copied };
};

describe("book on a phone", () => {
  it("hands over what was copied, even when the clipboard refuses", () => {
    const writeText = vi.fn(() => Promise.reject(new Error("no")));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const { book, copied } = make();
    let found: HTMLElement | null = null;
    for (const id of book.pages) {
      book.open(id);
      found = book.element.querySelector(".book-fence, .book-command");
      if (found) break;
    }
    found!.click();
    expect(copied).toHaveBeenCalledWith(found!.textContent);
    expect(writeText).toHaveBeenCalledWith(found!.textContent);
    vi.unstubAllGlobals();
  });

  it("does not raise the keyboard when going back to the contents", () => {
    const { root, book } = make();
    root.classList.add("touching");
    book.open(book.pages[0]!);
    book.element.querySelector<HTMLElement>(".book-back")!.click();
    expect(document.activeElement?.matches("input")).toBe(false);
    expect(book.element.querySelector("input")!.dataset["touch"]).toBe("Search the binder");
  });
});
