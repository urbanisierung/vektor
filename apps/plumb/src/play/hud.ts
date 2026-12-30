/** What stands over the picture while one plays: a step back, a break, what the button does, a word now and then. */
import { el } from "./dom";
import type { With } from "./words";

export interface Hud {
  show(on: boolean): void;
  hint(text: string | null): void;
  /** What the button would do, null for nothing. On a phone the button itself says it. */
  act(text: string | null, hand: With): void;
}
const KEY = { keys: "Space", pad: "A", touch: "" };

export function createHud(root: HTMLElement, pause: () => void, back: () => void): Hud {
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const key = el("kbd");
  const does = el("span");
  const act = el("p", { cls: "act", hidden: true }, key, does);
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el(
      "div",
      { cls: "right" },
      el("button", { type: "button", cls: "round back", onclick: back, title: "Step back (R)", aria: { label: "Step back" } }), // prettier-ignore
      el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } }), // prettier-ignore
    ),
    words,
    act,
  );
  root.append(all);
  let said: string | null = null;
  let doing: string | null = null;
  let by: With | null = null;
  return {
    show(on) {
      all.hidden = !on;
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    act(text, hand) {
      if (text === doing && hand === by) return;
      [doing, by] = [text, hand];
      act.hidden = !text || hand === "touch";
      key.textContent = KEY[hand];
      if (text) does.textContent = text;
    },
  };
}
