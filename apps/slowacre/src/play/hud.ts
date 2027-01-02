/** What is on the glass while one plays: the day, the road, Marrow, the seeds, and what the hand would do. */
import { isPhone } from "@vektor/shell";
import { CROP_IDS, type CropId, CROPS } from "../core/goods";
import { STOPS } from "../core/tuning";
import type { World } from "../core/world";
import { el } from "./dom";
import type { With } from "./hands";
import { balance, icon, sign } from "./icons";
import { clock, complaint, feels, prompt, upper, where } from "./words";

export interface Hud {
  show(on: boolean): void;
  /** A line that goes away by itself. */
  toast(text: string, item?: Node): void;
  update(world: World, dt: number, by: With): void;
}
interface Acts {
  pause(): void;
  book(): void;
  card(): void;
  pick(crop: CropId): void;
}
/** Writes only what has changed. */
const put = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};
const STAY = 3.6;

const bar = (name: string, title: string): [HTMLElement, HTMLElement] => {
  const fill = el("i");
  return [
    el("div", { cls: `bar ${name}`, title }, el("span", {}, title), el("div", {}, fill)),
    fill,
  ];
};
const tool = (name: "pause" | "book" | "camera", text: string, run: () => void): HTMLElement =>
  el("button", { type: "button", cls: `round ${name}`, title: text, aria: { label: text }, onclick: run }, sign(name)); // prettier-ignore
export function createHud(root: HTMLElement, acts: Acts): Hud {
  const day = el("b");
  const hour = el("span");
  const road = el("span", { cls: "road" });
  const sky = el("span", { cls: "sky" });
  const along = el("i");
  const track = el(
    "div",
    { cls: "track", title: "Her way to the next fork; the dots are villages" },
    along,
    ...STOPS.map((s) => {
      const dot = el("u");
      dot.style.left = `${s * 100}%`;
      return dot;
    }),
  );
  const date = el("div", { cls: "date slab" }, el("div", { cls: "line" }, sky, day, hour), road, track); // prettier-ignore

  const tilt = balance();
  const tilted = tilt.querySelector<SVGGElement>(".tilt")!;
  const mood = el("b");
  const [rest, restBar] = bar("rest", "Rested");
  const [drink, drinkBar] = bar("drink", "Water");
  const [happy, happyBar] = bar("happy", "Comfort");
  const buttons = el("b");
  const boards = el("b");
  const her = el(
    "div",
    { cls: "her slab" },
    el("div", { cls: "line" }, el("span", { cls: "name" }, "Marrow is "), mood),
    el("div", { cls: "body" }, tilt, el("div", { cls: "bars" }, rest, drink, happy)),
    el("div", { cls: "line purse" }, sign("button"), buttons, sign("board"), boards),
  );
  const tools = el("div", { cls: "tools" }, tool("pause", "Pause", acts.pause), tool("book", "The book", acts.book), tool("camera", "Postcard", acts.card)); // prettier-ignore

  const can = el("i");
  const cans = el("b");
  const seeds = el("div", { cls: "seeds" });
  const belt = el("div", { cls: "belt slab" }, el("div", { cls: "can", title: "Water in the can" }, sign("can"), el("div", {}, can), cans), seeds); // prettier-ignore
  const verb = el("b");
  const what = el("span");
  const cap = el("kbd");
  const hint = el("div", { cls: "prompt", hidden: true }, cap, el("div", {}, verb, what));
  const float = el("i");
  const green = el("u");
  const reel = el("div", { cls: "reel", hidden: true }, green, float);
  const plea = el("div", { cls: "plea", hidden: true });
  const toasts = el("div", { cls: "toasts", aria: { live: "polite" } });
  const all = el("div", { cls: "glass", hidden: true }, date, her, tools, belt, el("div", { cls: "middle" }, plea, reel, hint), toasts); // prettier-ignore
  root.append(all);

  let shown = "";
  let ages: { node: HTMLElement; left: number }[] = [];
  const drawSeeds = (world: World): void => {
    const { s } = world;
    const have = CROP_IDS.filter((c) => s.seeds[c] > 0 || c === s.pick);
    const key = have.map((c) => c + s.seeds[c]).join() + s.pick + world.place;
    if (key === shown) return;
    shown = key;
    seeds.replaceChildren(
      ...have.map((c, i) => {
        const likes = world.mood(c);
        return el(
          "button",
          {
            type: "button",
            cls: `seed ${likes}${c === s.pick ? " on" : ""}`,
            title: `${CROPS[c].name}: ${likes === "thrives" ? "thrives here" : likes === "sulks" ? "sulks here" : "does well enough here"}`,
            onclick: () => acts.pick(c),
          },
          icon(c),
          el("span", {}, String(s.seeds[c])),
          !isPhone() && i < 9 && el("small", {}, String(i + 1)),
        );
      }),
    );
  };
  return {
    show(on) {
      all.hidden = !on;
    },
    toast(text, item) {
      const node = el("div", { cls: "toast" }, item, text);
      toasts.append(node);
      ages.push({ node, left: STAY });
      if (ages.length > 5) ages.shift()!.node.remove();
    },
    update(world, dt, by) {
      const { s, line } = world;
      put(day, `Day ${s.day}`);
      put(hour, clock(s.hour));
      put(road, upper(where(world)));
      const now = s.weather === "clear" ? (s.hour > 20 ? "moon" : "sun") : s.weather;
      if (sky.dataset["now"] !== now) {
        sky.dataset["now"] = now;
        sky.replaceChildren(sign(now));
      }
      along.style.width = `${(s.miles / world.onRoad.miles) * 100}%`;
      put(mood, feels(s));
      restBar.style.width = `${100 - s.tired}%`;
      drinkBar.style.width = `${100 - s.thirst}%`;
      happyBar.style.width = `${s.comfort}%`;
      rest.classList.toggle("low", s.tired > 70);
      drink.classList.toggle("low", s.thirst > 65);
      happy.classList.toggle("low", s.comfort < 35);
      tilted.style.transform = `rotate(${Math.max(-14, Math.min(14, -world.lean * 4))}deg)`;
      put(buttons, String(s.buttons));
      put(boards, String(s.boards));
      can.style.width = `${(s.can / world.canSize) * 100}%`;
      put(cans, String(s.can));
      drawSeeds(world);

      const { verb: v, what: w } = prompt(world);
      hint.hidden = !v;
      if (v) {
        put(verb, v);
        put(what, w);
        put(cap, by === "pad" ? "A" : "Space");
        cap.hidden = by === "touch";
        hint.classList.toggle("now", line?.phase === "bite");
      }
      reel.hidden = line?.phase !== "pull";
      if (line?.phase === "pull") {
        green.style.left = `${line.from * 100}%`;
        green.style.width = `${(line.to - line.from) * 100}%`;
        float.style.left = `${line.at * 100}%`;
      }
      const wish = complaint(world);
      plea.hidden = !wish || Boolean(v);
      if (wish) put(plea, wish);
      for (const a of ages) {
        a.left -= dt;
        if (a.left < 0.5) a.node.classList.add("gone");
        if (a.left <= 0) a.node.remove();
      }
      if (ages.some((a) => a.left <= 0)) ages = ages.filter((a) => a.left > 0);
    },
  };
}
