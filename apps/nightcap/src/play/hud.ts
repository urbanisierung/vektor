/** What stands over the picture while one plays: the dreams, who is chosen, how many are home, and the track of the moon, on which time can be moved. */
import { isPhone } from "@vektor/shell";
import { FOLK, personOf } from "../core/folk";
import type { NightSim } from "../core/sim";
import { DREAMS, S } from "../core/tuning";
import { F } from "../core/world";
import { COLOURS, css, svg } from "../look/icons";
import type { Desk } from "./desk";
import { el } from "./dom";
import { sign } from "./marks";
import { DREAM_WORDS } from "./words";

export interface HudActs {
  pause(): void;
  pick(dream: number): void;
  plan(): void;
  speed(fast: boolean): void;
  wind(on: boolean): void;
  seek(share: number): void;
  release(): void;
  take(): void;
  give(): void;
  whole(): void;
  /** Enough are home: that will do. */
  night(): void;
}
export interface Hud {
  show(on: boolean): void;
  /** The line at the bottom of the picture for a while, null for none. */
  say(text: string | null, seconds?: number): void;
  /** A new night: other dreams. */
  begin(): void;
  update(dt: number, zoomed: boolean): void;
  /** Pixels that it covers above and below. */
  readonly above: number;
  readonly below: number;
}
export function createHud(
  root: HTMLElement,
  sim: NightSim,
  desk: Desk,
  acts: HudActs,
  strip: HTMLElement,
): Hud {
  const phone = isPhone();
  const home = el("b");
  const need = el("span");
  const awake = el("b");
  const woken = el("div", { cls: "chip woken", title: "Woken so far", hidden: true }, sign("awake", 20), awake); // prettier-ignore
  const name = el("b");
  const does = el("span");
  const label = el("div", { cls: "who", aria: { live: "off" } }, name, does);
  const words = el("p", { cls: "says", hidden: true, aria: { live: "polite" } });
  const bar = el("div", { cls: "dreams", role: "toolbar", aria: { label: "Dreams" } });
  const button = (mark: Parameters<typeof sign>[0], title: string, key: string, run: () => void, cls = ""): HTMLButtonElement => // prettier-ignore
    el("button", { type: "button", cls: `round ${cls}`, title: key && !phone ? `${title} (${key})` : title, tabIndex: -1, aria: { label: title }, onclick: run }, sign(mark)); // prettier-ignore
  const plan = button("plan", "Plan: time stands still", "T", acts.plan);
  const slow = button("slow", "Slow", "V", () => acts.speed(false));
  const fast = button("fast", "Fast", "F", () => acts.speed(true));
  const back = button("back", "Wind the night back: hold", "Z", () => {}, "wind");
  back.addEventListener("pointerdown", (e) => {
    back.setPointerCapture(e.pointerId);
    acts.wind(true);
  });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) back.addEventListener(end, () => acts.wind(false)); // prettier-ignore
  back.addEventListener("contextmenu", (e) => e.preventDefault());
  const take = button("take", "Call the dream back", "X", acts.take, "take");
  const give = button("give", "Give the dream", "Space", acts.give, "give");
  const enough = el("button", { type: "button", cls: "night", hidden: true, tabIndex: -1, onclick: acts.night }, phone ? "Good night" : "Good night (G)"); // prettier-ignore
  const whole = button("whole", "The whole town", "0", acts.whole, "whole");
  const moon = el("i", { cls: "moon" });
  const lived = el("i", { cls: "lived" });
  const dots = el("div", { cls: "dots" });
  const track = el("div", { cls: "track", title: "Drag the moon to go back in the night", aria: { hidden: "true" } }, lived, dots, moon); // prettier-ignore
  const top = el(
    "div",
    { cls: "top" },
    el(
      "div",
      { cls: "chips" },
      el("div", { cls: "chip", title: "Home in bed" }, sign("bed", 24), home, need),
      woken,
      enough,
    ),
    track,
    el("div", { cls: "time" }, back, plan, slow, fast, button("pause", "Menu", "Esc", acts.pause, "menu-button")), // prettier-ignore
  );
  const bottom = el(
    "div",
    { cls: "bottom" },
    strip,
    label,
    el("div", { cls: "hand" }, whole, bar, take, phone ? give : null),
  );
  const all = el("div", { cls: "play-hud", hidden: true }, top, words, bottom);
  root.append(all);
  const room = [0, 0];
  const watch = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) if (contentRect.height > 0) room[target === top ? 0 : 1] = contentRect.height; // prettier-ignore
  });
  watch.observe(top);
  watch.observe(bottom);

  // Time as long as a finger is on the moon's track.
  let reach = 1;
  const move = (e: PointerEvent): void => {
    const box = track.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    acts.seek(Math.min(1, Math.max(0, (share * reach) / Math.max(1, sim.night.end))));
  };
  track.addEventListener("pointerdown", (e) => {
    track.setPointerCapture(e.pointerId);
    reach = span();
    move(e);
  });
  track.addEventListener("pointermove", (e) => track.hasPointerCapture(e.pointerId) && move(e));
  for (const end of ["pointerup", "pointercancel"]) track.addEventListener(end, acts.release);
  /** Steps that the whole track stands for. */
  const span = (): number => {
    let most = 5400;
    while (most < sim.night.end * 1.05) most *= 1.5;
    return most;
  };

  const was = { home: -1, woken: -1, chosen: -2, state: "", at: -1, end: -1, deeds: -1, plan: false, speed: 0, wind: false }; // prettier-ignore
  let buttons: { dream: number; node: HTMLButtonElement; count: HTMLElement; left: number }[] = [];
  let hand = -1;
  let left = 0;
  return {
    get above() {
      return room[0]!;
    },
    get below() {
      return room[1]!;
    },
    show(on) {
      all.hidden = !on;
    },
    say(text, seconds = 7) {
      left = text ? seconds : 0;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    begin() {
      const { world } = sim.night;
      need.textContent = `of ${world.level.need}${world.level.need < world.count ? ` · ${world.count} in all` : ""}`; // prettier-ignore
      buttons = desk.bar.map((dream, i) => {
        const key = DREAMS[dream - 1]!;
        const count = el("b");
        const node = el("button", { type: "button", tabIndex: -1, title: `${DREAM_WORDS[key].name}${phone ? "" : ` (${i + 1})`}: ${DREAM_WORDS[key].does}`, aria: { label: DREAM_WORDS[key].name }, onclick: () => acts.pick(dream) }); // prettier-ignore
        node.style.setProperty("--c", css(COLOURS[key]));
        node.innerHTML = svg(key, 34);
        node.append(count, phone ? "" : el("small", {}, String(i + 1)));
        return { dream, node, count, left: -1 };
      });
      bar.replaceChildren(...buttons.map((b) => b.node));
      Object.assign(was, { home: -1, woken: -1, chosen: -2, state: "", deeds: -1 });
      hand = -1;
    },
    update(dt, zoomed) {
      const { night } = sim;
      const { world } = night;
      if (left > 0 && (left -= dt) <= 0) words.hidden = true;
      if (world.home !== was.home) {
        home.textContent = String((was.home = world.home));
        home.parentElement!.classList.toggle("enough", world.won);
        enough.hidden = !world.won;
      }
      if (world.woken !== was.woken) {
        awake.textContent = String((was.woken = world.woken));
        woken.hidden = world.woken === 0;
      }
      for (const b of buttons) {
        const n = world.stock(b.dream);
        if (n !== b.left) {
          b.count.textContent = String((b.left = n));
          b.node.classList.toggle("none", n === 0);
        }
      }
      if (desk.dream !== hand) {
        hand = desk.dream;
        for (const b of buttons) b.node.setAttribute("aria-pressed", String(b.dream === hand));
        was.state = "";
      }
      // Who it is, and what is in hand for them.
      const { chosen } = desk;
      const own = chosen >= 0 ? world.get(chosen, F.dream) : 0;
      const state = `${chosen} ${own} ${desk.ready} ${chosen >= 0 && world.get(chosen, F.state) === S.awake}`;
      if (state !== was.state) {
        was.state = state;
        const person = chosen >= 0 ? FOLK[personOf(sim.number, chosen)] : undefined;
        name.textContent = person ? person.name : "";
        const d = DREAMS[desk.dream - 1];
        does.textContent = !d
          ? ""
          : own
            ? `dreams: ${DREAM_WORDS[DREAMS[own - 1]!].name}`
            : world.stock(desk.dream) === 0
              ? `${DREAM_WORDS[d].name}: none left`
              : `${DREAM_WORDS[d].name}: ${DREAM_WORDS[d].does}`;
        take.classList.toggle("off", own === 0);
        give.classList.toggle("off", !desk.ready);
      }
      whole.classList.toggle("off", !zoomed);
      if (desk.plan !== was.plan) {
        plan.setAttribute("aria-pressed", String((was.plan = desk.plan)));
        all.classList.toggle("planning", desk.plan);
      }
      if (desk.speed !== was.speed) {
        was.speed = desk.speed;
        slow.setAttribute("aria-pressed", String(desk.speed < 1));
        fast.setAttribute("aria-pressed", String(desk.speed > 1));
        fast.classList.toggle("twice", desk.speed > 3);
      }
      const winds = desk.held;
      if (winds !== was.wind) all.classList.toggle("winds", (was.wind = winds));
      const most = span();
      const at = Math.round((world.tick / most) * 1000);
      if (at !== was.at) {
        moon.style.left = `${(was.at = at) / 10}%`;
      }
      const end = Math.round((night.end / most) * 1000);
      if (end !== was.end) lived.style.width = `${(was.end = end) / 10}%`;
      const deeds = night.deeds.length * 1e6 + most;
      if (deeds !== was.deeds) {
        was.deeds = deeds;
        dots.replaceChildren(
          ...night.deeds.map((d) => {
            const dot = el("i");
            dot.style.left = `${(d.tick / most) * 100}%`;
            dot.style.background = d.dream ? css(COLOURS[DREAMS[d.dream - 1]!]) : "#8fa0cc";
            return dot;
          }),
        );
      }
    },
  };
}
