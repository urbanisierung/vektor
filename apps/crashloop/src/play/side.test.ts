// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vite-plus/test";
import { createLabel, placeLabel } from "./label";
import { createSide } from "./side";

const make = () => {
  document.body.replaceChildren();
  const root = document.createElement("div");
  document.body.append(root);
  const input = document.createElement("input");
  input.placeholder = "Search   /";
  input.dataset["touch"] = "Search";
  const book = document.createElement("div");
  book.append(input);
  const side = createSide(
    root,
    { book, phone: document.createElement("div") },
    { changed() {}, close() {} },
  );
  return { root, input, side };
};

const type = (input: HTMLElement) => {
  const heard = vi.fn();
  window.addEventListener("keydown", heard);
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
  window.removeEventListener("keydown", heard);
  return heard.mock.calls.length;
};

describe("side panel", () => {
  it("keeps typing from the window in touch mode only", () => {
    const { root, input } = make();
    expect(type(input)).toBe(1);
    root.classList.add("touching");
    expect(type(input)).toBe(0);
  });

  it("names no key in a placeholder in touch mode", () => {
    const { root, input, side } = make();
    root.classList.add("touching");
    side.show("book");
    expect(input.placeholder).toBe("Search");
    side.show(null);
    root.classList.remove("touching");
    side.show("book");
    expect(input.placeholder).toBe("Search   /");
  });
});

describe("label", () => {
  it("stands above the point and stays on the screen", () => {
    expect(placeLabel(400, 200, 200, 60, 800, 400)).toEqual({ left: 300, top: 124 });
    expect(placeLabel(5, 10, 200, 60, 800, 400)).toEqual({ left: 8, top: 26 });
    expect(placeLabel(795, 399, 200, 60, 800, 400)).toEqual({ left: 592, top: 323 });
  });

  it("goes back to the middle without a place", () => {
    const label = createLabel();
    label.at(100, 100);
    expect(label.element.style.transform).toBe("none");
    label.at(0, null);
    expect(label.element.getAttribute("style") ?? "").toBe("");
  });
});
