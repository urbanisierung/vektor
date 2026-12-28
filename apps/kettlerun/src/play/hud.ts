/** What stands over the picture while one plays: water, sugar, the way to the menu, a word now and then. */
import { TANK } from "../core/world";
import { el } from "./dom";

export interface Hud {
  show(on: boolean): void;
  /** `water` in portions; `boil`: share of the boiling that is left, 0 none. */
  tank(water: number, boil: number): void;
  sugar(bits: number): void;
  drops(taken: number): void;
  /** Null takes the words away. */
  hint(text: string | null): void;
  /** Darkens the picture while the kettle is on its way back. */
  dark(on: boolean): void;
  /** The tank shakes: there was not enough for steam. */
  dry(): void;
}

export function createHud(root: HTMLElement, pause: () => void): Hud {
  const cells = Array.from({ length: TANK.most }, () => el("i"));
  const tank = el(
    "div",
    { cls: "tank", role: "img", aria: { label: "Water in the kettle" } },
    ...cells,
  );
  const lumps = [0, 1, 2].map(() => el("i"));
  const count = el("span", { cls: "count" });
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const night = el("div", { cls: "night", aria: { hidden: "true" } });
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "left" }, tank, el("div", { cls: "small" }, el("b", { cls: "drop" }), count)),
    el(
      "div",
      { cls: "right" },
      el("div", { cls: "sugar", role: "img", aria: { label: "Sugar cubes found" } }, ...lumps),
      el("button", {
        type: "button",
        cls: "pause",
        onclick: pause,
        aria: { label: "Pause" },
      }),
    ),
    words,
  );
  root.append(night, all);
  let shown = -1;
  let boiling = -1;
  let found = -1;
  let taken = -1;
  let said: string | null = null;
  return {
    show(on) {
      all.hidden = !on;
    },
    tank(water, boil) {
      const w = Math.round((boil > 0 ? boil * TANK.most : water) * 12);
      if (w === shown && Number(boil > 0) === boiling) return;
      shown = w;
      boiling = Number(boil > 0);
      tank.classList.toggle("boils", boil > 0);
      cells.forEach((c, i) =>
        c.style.setProperty("--full", String(Math.max(0, Math.min(1, w / 12 - i)))),
      );
    },
    sugar(bits) {
      if (bits === found) return;
      found = bits;
      lumps.forEach((l, i) => l.classList.toggle("on", (bits & (1 << i)) !== 0));
    },
    drops(n) {
      if (n !== taken) count.textContent = String((taken = n));
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    dark(on) {
      night.classList.toggle("on", on);
    },
    dry() {
      tank.classList.remove("dry");
      void tank.offsetWidth;
      tank.classList.add("dry");
    },
  };
}
