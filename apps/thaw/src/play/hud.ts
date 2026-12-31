/** Over the picture: the hour as a dial that thaws, the ember, the warmth, and frost at the edges when it goes. */
import { count } from "../core/journey";
import { FOES, HOUR } from "../core/tuning";
import type { World } from "../core/world";
import { el } from "./dom";

export interface Hud {
  show(on: boolean): void;
  hint(text: string | null): void;
  /** The name of a hall, for some seconds. */
  title(text: string, below: string): void;
  /** A word that a thing found is worth. */
  note(text: string): void;
  /** `clock`: seconds to show instead of the hour, or null. Once per frame; writes only what has changed. */
  update(world: World, dt: number, clock: number | null): void;
}
const NS = "http://www.w3.org/2000/svg";
const svg = (tag: string, attrs: Record<string, string | number>): SVGElement => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};
const ROUND = 2 * Math.PI * 20;
export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`; // prettier-ignore

const bar = (cls: string, label: string): [HTMLElement, HTMLElement] => {
  const fill = el("i");
  return [el("div", { cls: `bar ${cls}` }, el("span", {}, label), el("div", {}, fill)), fill];
};
export function createHud(root: HTMLElement, pause: () => void): Hud {
  const face = svg("svg", { viewBox: "0 0 52 52", class: "dial", "aria-hidden": "true" });
  const rest = svg("circle", { cx: 26, cy: 26, r: 20, class: "ice", "stroke-dasharray": ROUND, transform: "rotate(-90 26 26)" }); // prettier-ignore
  const hand = svg("line", { x1: 26, y1: 26, x2: 26, y2: 11, class: "hand" });
  for (let i = 0; i < 12; i++) face.append(svg("line", { x1: 26, y1: 2, x2: 26, y2: i % 3 ? 3.6 : 5, class: "tick", transform: `rotate(${i * 30} 26 26)` })); // prettier-ignore
  face.append(rest, hand);
  const minute = el("b", { cls: "minute" });
  const [ember, emberFill] = bar("ember", "Ember");
  const [warmth, warmthFill] = bar("warmth", "Warmth");
  const found = el("div", { cls: "found" });
  const foe = el("div", { cls: "foe", hidden: true });
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const name = el("div", { cls: "place", hidden: true });
  const note = el("p", { cls: "note", hidden: true, aria: { live: "polite" } });
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "left" }, el("div", { cls: "hour" }, face, minute), el("div", { cls: "bars" }, ember, warmth)), // prettier-ignore
    el("div", { cls: "right" }, found, foe, el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } })), // prettier-ignore
    name,
    note,
    words,
  );
  const cold = el("div", { cls: "cold" });
  root.append(cold, all);
  const was = { minute: "", arc: -1, ember: -1, warmth: -1, cold: -1, found: "", foe: "" };
  let said: string | null = null;
  let [named, noted] = [0, 0];
  return {
    show(on) {
      all.hidden = !on;
      if (!on) {
        cold.style.opacity = "0";
        was.cold = 0;
      }
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    title(text, below) {
      name.replaceChildren(el("b", {}, text), el("span", {}, below));
      name.hidden = true;
      // The animation begins again.
      void name.offsetWidth;
      name.hidden = false;
      named = 5;
    },
    note(text) {
      note.textContent = text;
      note.hidden = true;
      void note.offsetWidth;
      note.hidden = false;
      noted = 3.4;
    },
    update(world, dt, clock) {
      const { run } = world;
      if (named > 0 && (named -= dt) <= 0) name.hidden = true;
      if (noted > 0 && (noted -= dt) <= 0) note.hidden = true;
      const text = clock === null ? `${Math.floor(world.minute)} min` : clockText(Math.floor(clock * 10) / 10); // prettier-ignore
      if (text !== was.minute) minute.textContent = was.minute = text;
      const arc = Math.round((world.minute / HOUR) * 240);
      if (arc !== was.arc) {
        was.arc = arc;
        rest.setAttribute("stroke-dashoffset", String((-ROUND * arc) / 240));
        hand.setAttribute("transform", `rotate(${arc * 1.5} 26 26)`);
        face.classList.toggle("late", arc > 212);
      }
      const e = Math.round(run.ember * 100);
      if (e !== was.ember) {
        was.ember = e;
        emberFill.style.width = `${e}%`;
        ember.classList.toggle("low", e < 18);
      }
      const w = Math.round(run.warmth * 100);
      if (w !== was.warmth) {
        was.warmth = w;
        warmthFill.style.width = `${w}%`;
        warmth.classList.toggle("low", w < 35);
      }
      const chill = world.hero.state === "lost" ? 100 : Math.max(0, Math.round((0.75 - run.warmth) * 125)); // prettier-ignore
      if (chill !== was.cold) cold.style.opacity = String((was.cold = chill) / 100);
      const birds = count(run.birds);
      const guests = count(run.guests);
      const f = `${birds ? `${birds} ${birds === 1 ? "bird" : "birds"}` : ""}${birds && guests ? " · " : ""}${guests ? `${guests} thawed` : ""}`; // prettier-ignore
      if (f !== was.found) found.textContent = was.found = f;
      const other = world.foes[world.against];
      const pips = other && other.kind !== "bear" ? "◆".repeat(other.hp) + "◇".repeat(FOES[other.kind].hp - other.hp) : ""; // prettier-ignore
      if (pips !== was.foe) {
        was.foe = foe.textContent = pips;
        foe.hidden = !pips;
      }
    },
  };
}
