/** What stands over the picture while one plays: the flame, the hearts, the loop, the seconds, and now and then a word. */
import { HZ, LOOP, LOOPS } from "../core/tuning";
import type { World } from "../core/world";
import { el } from "./dom";

export interface Hud {
  show(on: boolean): void;
  hint(text: string | null): void;
  /** Once per frame; writes only what has changed. */
  update(world: World, dt: number): void;
}
export function createHud(root: HTMLElement, pause: () => void): Hud {
  const fill = el("i");
  const flame = el("div", { cls: "flame", title: "Flame", aria: { hidden: "true" } }, fill);
  const hearts = el("div", { cls: "hearts" });
  const springs = el("div", { cls: "springs" });
  const loop = el("b");
  const left = el("span");
  const score = el("div", { cls: "score" });
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "left" }, flame, hearts, springs),
    el("div", { cls: "loop" }, loop, left),
    el(
      "div",
      { cls: "right" },
      score,
      el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } }), // prettier-ignore
    ),
    words,
  );
  const red = el("div", { cls: "red", hidden: true });
  root.append(red, all);
  const was = { flame: -1, hearts: "", springs: -1, loop: -1, left: -1, score: -1, red: -1 };
  let said: string | null = null;
  let shown = 0;
  return {
    show(on) {
      all.hidden = !on;
      if (!on) red.hidden = true;
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    update(world, dt) {
      const share = Math.round((world.flame / world.mostFlame) * 100);
      if (share !== was.flame) {
        was.flame = share;
        fill.style.width = `${share}%`;
        flame.classList.toggle("low", share < 35);
      }
      const h = `${world.hearts}/${world.mostHearts}`;
      if (h !== was.hearts) {
        was.hearts = h;
        hearts.replaceChildren(
          ...Array.from({ length: world.mostHearts }, (_, i) =>
            el("i", { cls: i < world.hearts ? "" : "gone" }),
          ),
        );
        hearts.setAttribute("aria-label", `${world.hearts} hearts`);
      }
      if (world.springs !== was.springs) {
        was.springs = world.springs;
        springs.textContent = `${world.springs} ${world.springs === 1 ? "spring" : "springs"}`;
      }
      if (world.loop !== was.loop) loop.textContent = `Loop ${(was.loop = world.loop) + 1} of ${LOOPS}`; // prettier-ignore
      const seconds = Math.ceil((LOOP - world.tick) / HZ);
      if (seconds !== was.left) {
        left.textContent = String((was.left = seconds));
        left.classList.toggle("soon", seconds <= 5);
      }
      shown += (world.score - shown) * Math.min(1, dt * 8);
      const points = Math.round(shown);
      if (points !== was.score) score.textContent = String((was.score = points));
      // The edges turn red as long as one is spared after a bite.
      const hurt = world.phase === "loop" && world.hearts < world.mostHearts && world.spared > 30 ? 1 : 0; // prettier-ignore
      if (hurt !== was.red) red.hidden = !(was.red = hurt);
    },
  };
}
