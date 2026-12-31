/** What stands over the picture while one plays. */
import { isPhone } from "@vektor/shell";
import type { Item } from "../core/blocks";
import { layerAt, xOf, zOf } from "../core/grid";
import { CHAPTERS, NIGHT, RELICS } from "../core/story";
import type { World } from "../core/world";
import { drawChart, hourName, metres } from "./chart";
import { el } from "./dom";
import { icon } from "./icons";
import { aimed, title } from "./words";
import type { With } from "./hands";

export const SLOTS = 8;
export interface Belt {
  readonly items: (Item | null)[];
  at: number;
}
export interface Hud {
  show(on: boolean): void;
  /** Something small at the edge: "+3 Timber". */
  got(item: Item, n: number): void;
  /** Something larger, for some seconds. */
  tell(head: string, text?: string, seconds?: number): void;
  hint(text: string | null): void;
  /** Once per frame; writes only what has changed. */
  update(world: World, belt: Belt, hand: With, dt: number): void;
  /** Everything anew: another world. */
  reset(): void;
}
/** Degrees that the strip of the compass shows. */
const WIDE = 130;
interface Mark {
  node: HTMLElement;
  x: number;
  z: number;
  on: boolean;
}

const goalOf = (w: World): string => {
  if (w.mode === "daily") return `The tide of the day|Dry ground at high water counts`;
  if (w.mode === "free") return "";
  const c = CHAPTERS[w.chapter];
  if (!c) return "";
  if (w.chapter === NIGHT) {
    const dry = w.land.stones.filter((s) => w.stoneDry(s)).length;
    const left = w.great - w.day;
    return `${c.title}|${left > 0 ? `In ${left} ${left === 1 ? "day" : "days"}` : "Tonight"}|Tide stones dry: ${dry} of 6, 4 are enough|${w.flameBurns ? "The hearth burns" : "The hearth is out"}`; // prettier-ignore
  }
  const rows = (Object.keys(c.needs) as Item[]).map((i) => {
    const need = c.needs[i]!;
    const have = need - w.wants(i);
    const own = Math.min(w.wants(i), w.count(i));
    return `${w.wants(i) <= own ? "+" : ""}${title(i)} ${have + own}/${need}`;
  });
  const old = c.relics.map((r) => `${w.relics.has(r) ? "+" : ""}${RELICS[r]!.name}`);
  return [c.title, ...rows, ...old].join("|");
};
export function createHud(
  root: HTMLElement,
  acts: { pause(): void; pack(): void; almanac(): void; slot(i: number): void },
): Hud {
  // prettier-ignore
  const phone = isPhone();
  const hearts = el("div", { cls: "hearts" });
  const breath = el("i");
  const air = el("div", { cls: "air", hidden: true, title: "Breath" }, breath);
  const goalHead = el("b");
  const goalList = el("ul");
  const goal = el("div", { cls: "goal" }, goalHead, goalList);
  const curve = el("canvas", { cls: "curve" });
  const day = el("b");
  const hour = el("span");
  const tonight = el("span", { cls: "tonight" });
  const gauge = el("button", { type: "button", cls: "gauge", onclick: acts.almanac, title: "Almanac (M)" }, el("div", {}, day, hour), curve, tonight); // prettier-ignore
  const strip = el("div", { cls: "compass", aria: { hidden: "true" } });
  const cross = el("i", { cls: "cross" });
  const aimName = el("b");
  const aimDoes = el("span");
  const aim = el("div", { cls: "aim" }, aimName, aimDoes);
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const toldHead = el("b");
  const toldText = el("span");
  const told = el("div", { cls: "told", aria: { live: "polite" } }, toldHead, toldText);
  const news = el("div", { cls: "news" });
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const count = el("span");
    const picture = el("i");
    const b = el("button", { type: "button", cls: "slot", tabIndex: -1, onclick: () => acts.slot(i) }, picture, count, phone ? null : el("kbd", {}, String(i + 1))); // prettier-ignore
    return { b, count, picture };
  });
  const holdName = el("div", { cls: "hold" });
  const belt = el(
    "div",
    { cls: "belt" },
    holdName,
    el("div", { cls: "slots" }, ...slots.map((s) => s.b)),
  );
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "left" }, hearts, air, goal),
    strip,
    el("div", { cls: "right" }, gauge, el("button", { type: "button", cls: "round pause", onclick: acts.pause, title: "Pause (Esc)", aria: { label: "Pause" } })), // prettier-ignore
    cross,
    aim,
    told,
    words,
    news,
    belt,
  );
  const veil = el("div", { cls: "veil", hidden: true });
  const sleep = el("div", { cls: "sleep" });
  root.append(veil, sleep, all);

  const marks: Record<"tower" | "relic" | "home" | "lost", Mark> = {
    tower: mark("Tower"),
    relic: mark(""),
    home: mark("Bed"),
    lost: mark("Your things"),
  };
  function mark(text: string): Mark {
    const node = el("span", {}, text);
    node.hidden = true;
    strip.append(node);
    return { node, x: 0, z: 0, on: false };
  }
  const was = { hearts: "", air: -1, goal: "", day: "", hour: "", tonight: "", aim: "", held: "", slots: "", red: false, asleep: false, relic: -2 }; // prettier-ignore
  const every = Object.values(marks);
  let said: string | null = null;
  let slow = 0;
  let soon = 0;
  let toldFor = 0;
  let heldFor = 0;
  /** What came in just now, added up for a moment. */
  const lines = new Map<Item, { node: HTMLElement; n: number; left: number }>();

  const place = (m: Mark, on: boolean, x: number, z: number): void => {
    m.on = on;
    m.x = x;
    m.z = z;
    if (!on) m.node.hidden = true;
  };
  /** What need not be right in every frame. */
  const rest = (w: World): void => {
    const g = goalOf(w);
    if (g !== was.goal) {
      was.goal = g;
      const [head = "", ...rows] = g.split("|");
      goalHead.textContent = head;
      goalList.replaceChildren(...rows.map((r) => el("li", { cls: r.startsWith("+") ? "done" : "" }, r.replace("+", "")))); // prettier-ignore
      goal.hidden = !g;
    }
    const d = `Day ${w.day}`;
    if (d !== was.day) day.textContent = was.day = d;
    const h = hourName(w.part);
    if (h !== was.hour) hour.textContent = was.hour = h;
    const t = `Tonight ${metres(w.tide.high)}`;
    if (t !== was.tonight) {
      tonight.textContent = was.tonight = t;
      gauge.classList.toggle("spring", w.tide.spring);
    }
    drawChart(curve, { tide: w.tide, part: w.part, feet: layerAt(w.y + 0.1) });
    const { land } = w;
    place(marks.tower, w.mode !== "free" && w.mode !== "daily", xOf(land.tower), zOf(land.tower));
    const relic = w.mode === "daily" ? undefined : CHAPTERS[w.chapter]?.relics.find((r) => !w.relics.has(r)); // prettier-ignore
    const at = relic === undefined ? -1 : land.ruins[relic]!;
    place(marks.relic, at >= 0, at < 0 ? 0 : xOf(at), at < 0 ? 0 : zOf(at));
    if (at !== was.relic) {
      was.relic = at;
      if (relic !== undefined) marks.relic.node.textContent = RELICS[relic]!.name;
    }
    const bed = w.bed < 0 ? -1 : Math.floor(w.bed / 56);
    place(marks.home, bed >= 0, bed < 0 ? 0 : xOf(bed), bed < 0 ? 0 : zOf(bed));
    place(marks.lost, w.lostAt >= 0, w.lostAt < 0 ? 0 : xOf(w.lostAt), w.lostAt < 0 ? 0 : zOf(w.lostAt)); // prettier-ignore
  };
  /** What the eye would miss a moment later. */
  const often = (w: World, b: Belt, hand: With): void => {
    const h = `${w.hearts}/${w.mostHearts}`;
    if (h !== was.hearts) {
      was.hearts = h;
      // Two to a heart.
      hearts.replaceChildren(...Array.from({ length: Math.ceil(w.mostHearts / 2) }, (_, i) => el("i", { cls: w.hearts >= i * 2 + 2 ? "" : w.hearts === i * 2 + 1 ? "half" : "gone" }))); // prettier-ignore
      hearts.setAttribute("aria-label", `${w.hearts / 2} hearts`);
    }
    hearts.hidden = w.mode === "quiet" || w.mode === "free";
    const share = Math.round((w.breath / w.mostBreath) * 50) * 2;
    if (share !== was.air) {
      was.air = share;
      air.hidden = share >= 100;
      breath.style.width = `${share}%`;
      air.classList.toggle("low", share < 35);
    }
    const [name, does] = aimed(w, hand);
    if (name + does !== was.aim) {
      was.aim = name + does;
      aimName.textContent = name;
      aimDoes.textContent = does;
    }
    cross.hidden = w.asleep;
    let now = String(b.at);
    for (const i of b.items) now += i ? `|${i}${w.mode === "free" ? "" : w.count(i)}` : "|";
    if (now !== was.slots) {
      was.slots = now;
      for (const [i, s] of slots.entries()) {
        const item = b.items[i];
        s.b.classList.toggle("on", i === b.at);
        s.b.setAttribute("aria-label", item ? `${title(item)}, ${w.count(item)}` : "Empty");
        const of = item ?? "";
        if (s.b.dataset.of !== of) {
          s.b.dataset.of = of;
          s.picture.replaceChildren(...(item ? [icon(item)] : []));
        }
        s.count.textContent = item && w.mode !== "free" ? String(w.count(item)) : "";
        s.b.classList.toggle("none", !!item && w.count(item) === 0);
      }
    }
    const held = b.items[b.at];
    const holds = held ? title(held) : "";
    if (holds !== was.held) {
      was.held = holds;
      holdName.textContent = holds;
      heldFor = 1.6;
    }
  };
  return {
    show(on) {
      all.hidden = !on;
      if (!on) veil.hidden = true;
    },
    got(item, n) {
      const had = lines.get(item);
      if (had) {
        had.n += n;
        had.left = 2.6;
        had.node.lastChild!.textContent = `+${had.n} ${title(item)}`;
        return;
      }
      const node = el("div", {}, icon(item), `+${n} ${title(item)}`);
      news.append(node);
      lines.set(item, { node, n, left: 2.6 });
    },
    tell(head, text = "", seconds = 5) {
      toldHead.textContent = head;
      toldText.textContent = text;
      told.classList.add("on");
      toldFor = seconds;
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    reset() {
      Object.assign(was, { hearts: "", goal: "-", slots: "", held: "", relic: -2, aim: "-" });
      slow = soon = 0;
      toldFor = 0.01;
      for (const l of lines.values()) l.node.remove();
      lines.clear();
    },
    update(w, b, hand, dt) {
      if ((soon -= dt) <= 0) {
        soon = 0.07;
        often(w, b, hand);
      }
      if ((slow -= dt) <= 0) {
        slow = 0.25;
        rest(w);
      }
      const facing = w.input.yaw;
      for (const m of every) {
        if (!m.on) continue;
        const [dx, dz] = [m.x - w.x, m.z - w.z];
        const far = Math.hypot(dx, dz);
        // Yaw 0 looks to -z and grows to the left.
        let off = Math.atan2(-dx, -dz) - facing;
        off = ((off + Math.PI * 101) % (2 * Math.PI)) - Math.PI;
        const deg = Math.max(-WIDE / 2, Math.min(WIDE / 2, (-off * 180) / Math.PI));
        m.node.hidden = far < 5;
        m.node.style.left = `${50 + (deg / WIDE) * 92}%`;
        m.node.classList.toggle("side", Math.abs(deg) >= WIDE / 2 - 0.5);
      }
      if (heldFor > 0) heldFor -= dt;
      holdName.classList.toggle("on", heldFor > 0);
      if (toldFor > 0 && (toldFor -= dt) <= 0) told.classList.remove("on");
      for (const [item, l] of lines) {
        if ((l.left -= dt) > 0) continue;
        l.node.remove();
        lines.delete(item);
      }
      const red = w.spared > 40 && w.hearts < w.mostHearts && w.mode === "story";
      if (red !== was.red) veil.hidden = !(was.red = red);
      if (w.asleep !== was.asleep) sleep.classList.toggle("on", (was.asleep = w.asleep));
    },
  };
}
