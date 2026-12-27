/** What stands over the picture in flight: how many lamps call, the breath, labels on the rings, short words. */
import { button, el, many } from "./dom";

export interface Hud {
  show(on: boolean): void;
  /** `left`: lamps that still call tonight; `run`: right answers in a row. */
  tonight(left: number, run: number): void;
  /** 0..1. */
  breath(value: number): void;
  /** Words on the rings; null takes them away. */
  gates(texts: readonly string[] | null): void;
  /** Where ring `i` is on the page, in pixels; `size` is its radius there. */
  place(i: number, x: number, y: number, size: number): void;
  mark(i: number, look: "right" | "wrong"): void;
  /** Says something for a while. */
  say(text: string, seconds?: number): void;
  /** A hint that stays until the next one, null for none. */
  teach(text: string | null): void;
  /** A page that one has to put away. */
  page(title: string, text: string, done: () => void): void;
  readonly reading: boolean;
  putAway(): void;
}

export function createHud(
  root: HTMLElement,
  acts: { gate(i: number): void; menu(): void; home(): void },
): Hud {
  const count = el("span", { cls: "count" });
  const runs = el("span", { cls: "run" });
  const bar = el("i");
  const breath = el("div", { cls: "breath", aria: { hidden: "true" } }, bar);
  const top = el(
    "div",
    { cls: "top" },
    el("div", { cls: "tonight", aria: { live: "polite" } }, count, runs),
    el(
      "div",
      { cls: "corner" },
      button("Lighthouse", acts.home, "quiet home"),
      button("Menu", acts.menu, "quiet"),
    ),
  );
  const labels = [0, 1, 2].map((i) => {
    const node = el(
      "button",
      { type: "button", cls: "gate", hidden: true, onclick: () => acts.gate(i) },
      el("kbd", {}, String(i + 1)),
      el("span"),
    );
    return node;
  });
  const words = el("p", { cls: "words", hidden: true, aria: { live: "polite" } });
  const lesson = el("p", { cls: "lesson", hidden: true, aria: { live: "polite" } });
  const letter = el("section", { cls: "letter", hidden: true });
  const all = el(
    "div",
    { cls: "flight", hidden: true },
    top,
    breath,
    ...labels,
    lesson,
    words,
    letter,
  );
  root.append(all);
  let timer = 0;
  let last = -1;
  let shown = "";
  let after: (() => void) | null = null;
  const hud: Hud = {
    show(on) {
      all.hidden = !on;
    },
    tonight(left, run) {
      const key = `${left}/${run}`;
      if (key === shown) return;
      shown = key;
      count.textContent = left
        ? `${many(left, "lamp")} ${left === 1 ? "calls" : "call"}`
        : "All is lit";
      runs.textContent = run > 1 ? `${run} in a row` : "";
    },
    breath(value) {
      const step = Math.round(value * 50);
      if (step === last) return;
      last = step;
      bar.style.transform = `scaleX(${step / 50})`;
      breath.classList.toggle("full", step >= 50);
    },
    gates(texts) {
      labels.forEach((node, i) => {
        const text = texts?.[i];
        node.hidden = text === undefined;
        node.className = "gate";
        if (text === undefined) return;
        node.lastElementChild!.textContent = text;
        node.classList.toggle("long", text.length > 22);
      });
    },
    place(i, x, y, size) {
      const { style } = labels[i]!;
      style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      style.setProperty("--ring", `${size.toFixed(0)}px`);
    },
    mark(i, look) {
      labels[i]?.classList.add(look);
    },
    say(text, seconds = 3.5) {
      words.textContent = text;
      words.hidden = false;
      clearTimeout(timer);
      timer = window.setTimeout(() => (words.hidden = true), seconds * 1000);
    },
    teach(text) {
      lesson.hidden = !text;
      if (text) lesson.textContent = text;
    },
    page(title, text, done) {
      after = done;
      letter.replaceChildren(
        el("h2", {}, title),
        el("p", {}, text),
        button("Keep it", hud.putAway, "yes"),
      );
      letter.hidden = false;
    },
    get reading() {
      return !letter.hidden;
    },
    putAway() {
      letter.hidden = true;
      after?.();
      after = null;
    },
  };
  return hud;
}
