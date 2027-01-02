/** The sheet, the cross, what cannot be done, and the slips from the counter. */
import { isPhone } from "@vektor/shell";
import type { RoomData, Slip } from "../core/room";
import { NONE, type Refusal, SELF, type World } from "../core/world";
import { COLOURS } from "../look/things";
import { el } from "./dom";
import { CLERK, minus, nameOf, WHY } from "./words";

export interface Hud {
  show(on: boolean): void;
  /** Another room. */
  enter(room: RoomData): void;
  refuse(why: Refusal): void;
  say(slips: readonly Slip[]): void;
  update(world: World, dt: number): void;
}
const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;
/** Seconds that a slip stays, and between two. */
const STAY = 7;
const GAP = 1.6;

export function slip([who, text]: Slip): HTMLElement {
  return el("figure", { cls: `slip ${who}` }, el("figcaption", {}, CLERK[who]), el("p", {}, text));
}
export function createHud(root: HTMLElement, pause: () => void): Hud {
  const rows = el("ul");
  const total = el("b");
  const used = el("span");
  const sheet = el("section", { cls: "sheet", aria: { label: "The sheet" } }, el("h2", {}, "Sheet"), rows, el("p", { cls: "sum" }, "Sum ", total), el("p", { cls: "used" }, used)); // prettier-ignore
  const from = el("span", { cls: "from" });
  const to = el("span", { cls: "to" });
  const cross = el("div", { cls: "cross" }, el("i"), from, to);
  const why = el("p", { cls: "why", role: "status" });
  const slips = el("div", { cls: "slips" });
  const stop = el("button", { type: "button", cls: "stop", onclick: pause, aria: { label: "Pause" } }, "II"); // prettier-ignore
  const all = el("div", { cls: "hud", hidden: true }, sheet, cross, why, slips, !isPhone() && stop);
  root.append(all);
  let lines: { of: number; row: HTMLElement; n: HTMLElement; said: number; state: string }[] = [];
  let whyFor = 0;
  let aimed = "";
  let counted = "";
  let queue: Slip[] = [];
  let until = 0;
  const shown: { node: HTMLElement; left: number }[] = [];
  return {
    show(on) {
      all.hidden = !on;
    },
    enter(room) {
      lines = [];
      rows.replaceChildren();
      const add = (of: number, name: string, colour: string): void => {
        const n = el("b");
        const row = el("li", {}, el("i"), el("span", {}, name), n);
        row.style.setProperty("--tint", colour);
        rows.append(row);
        lines.push({ of, row, n, said: NaN, state: "" });
      };
      if (room.self) add(SELF, "Yourself", "#b8793f");
      room.things.forEach((t, i) => add(i, nameOf(t), css(COLOURS[t.tint])));
      why.textContent = counted = "";
      for (const s of shown) s.node.remove();
      shown.length = 0;
      queue = [];
    },
    refuse(reason) {
      why.textContent = WHY[reason];
      why.classList.remove("again");
      // Asked for its width it begins its animation anew.
      void why.offsetWidth;
      why.classList.add("again");
      whyFor = 2.4;
    },
    say(more) {
      queue.push(...more);
    },
    update(world, dt) {
      for (const line of lines) {
        const n = world.size(line.of);
        if (n !== line.said) {
          const rose = n > line.said;
          if (!Number.isNaN(line.said)) line.n.className = "";
          void line.n.offsetWidth;
          if (!Number.isNaN(line.said)) line.n.className = rose ? "rose" : "fell";
          line.said = n;
          line.n.textContent = minus(n);
          line.row.classList.toggle("red", n < 0);
        }
        const state = `${line.of === world.hook ? "hook" : ""} ${line.of === world.aim ? "aim" : ""}`; // prettier-ignore
        if (state !== line.state) {
          line.state = state;
          line.row.classList.toggle("hook", line.of === world.hook);
          line.row.classList.toggle("aim", line.of === world.aim);
        }
      }
      const count = `${world.count}/${world.sum}`;
      if (count !== counted) {
        counted = count;
        total.textContent = minus(world.sum);
        used.textContent = `${world.count} ${world.count === 1 ? "transfer" : "transfers"}, par ${world.room.par}`; // prettier-ignore
      }
      const { hook, aim } = world;
      const key = `${hook} ${aim} ${world.size(hook)} ${world.size(aim)}`;
      if (key !== aimed) {
        aimed = key;
        cross.classList.toggle("on", aim !== NONE);
        const { things } = world.room;
        from.textContent = hook === NONE ? "" : `${hook === SELF ? "Yourself" : nameOf(things[hook]!)} ${minus(world.size(hook))}`; // prettier-ignore
        to.textContent = aim === NONE || aim === hook ? "" : `${nameOf(things[aim]!)} ${minus(world.size(aim))}`; // prettier-ignore
      }
      if (whyFor > 0 && (whyFor -= dt) <= 0) why.textContent = "";
      until -= dt;
      if (queue.length > 0 && until <= 0) {
        const next = queue.shift()!;
        const node = slip(next);
        slips.append(node);
        shown.push({ node, left: STAY + next[1].length * 0.035 });
        until = GAP;
      }
      for (const s of shown) s.left -= dt;
      while (shown[0] && shown[0].left <= 0) shown.shift()!.node.remove();
    },
  };
}
