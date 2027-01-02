/** What stands over the picture while one plays. Writes to the page only what has changed. */
import type { Engine } from "@vektor/engine";
import type { Foe } from "../core/foe";
import { mostBreath, mostDraughts, mostLife, mostNotes } from "../core/progress";
import { FOES, TONES } from "../core/tuning";
import type { World } from "../core/world";
import { el } from "./dom";
import { offerOf } from "./words";
import type { With } from "./hands";

export interface Hud {
  show(on: boolean): void;
  update(w: World, dt: number, using: With, bellOf: (f: Foe) => ArrayLike<number> | null): void;
  /** A place that one comes to. */
  place(name: string): void;
  /** Something that was found, or happened: stands for some seconds. */
  tell(title: string, says?: string, seconds?: number): void;
  /** Somebody or something speaks, page by page; `then` after the last one. */
  speak(who: string, pages: readonly string[], then?: () => void): void;
  /** The next page. False when nobody speaks. */
  next(): boolean;
  readonly speaking: boolean;
}
const CAPS: Readonly<
  Record<With, { use: string; tones: readonly [string, string]; drink: string }>
> = {
  keys: { use: "F", tones: ["Q", "C"], drink: "R" },
  pad: { use: "A", tones: ["LT", "Y"], drink: "X" },
  touch: { use: "", tones: ["", ""], drink: "" },
};
const { max, min, abs, hypot, tan, round } = Math;

const bar = (
  cls: string,
  label: string,
): { box: HTMLElement; fill: HTMLElement; ghost: HTMLElement } => {
  const [fill, ghost] = [el("i"), el("s")];
  return {
    box: el("div", { cls: `bar ${cls}`, title: label, aria: { hidden: "true" } }, ghost, fill),
    fill,
    ghost,
  };
};
export function createHud(root: HTMLElement, engine: Engine, pause: () => void): Hud {
  const life = bar("life", "Life");
  const breath = bar("breath", "Breath");
  const drops = el("div", { cls: "draughts" });
  const notes = el("div", { cls: "notes" });
  const tones = el("div", { cls: "tones" });
  const bronze = el("b");
  const near = el("p", { cls: "near", hidden: true, aria: { live: "polite" } });
  const title = el("p", { cls: "place", hidden: true });
  const told = el("div", { cls: "told", hidden: true, aria: { live: "polite" } });
  const bossName = el("b");
  const bossLife = bar("great", "");
  const twinLife = bar("great twin", "");
  const pips = el("div", { cls: "pips" });
  const boss = el("div", { cls: "boss", hidden: true }, el("div", { cls: "row" }, bossName, pips), bossLife.box, twinLife.box); // prettier-ignore
  const says = el("div", { cls: "says" });
  const speech = el(
    "button",
    { type: "button", cls: "speech", hidden: true, onclick: () => hud.next() },
    says,
  );
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "own" }, life.box, breath.box, el("div", { cls: "row" }, drops, notes), tones),
    el(
      "div",
      { cls: "right" },
      el("span", { cls: "bronze", title: "Bronze" }, bronze),
      el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } }), // prettier-ignore
    ),
    title,
    told,
    near,
    boss,
    speech,
  );
  const hurt = el("div", { cls: "hurt" });
  const mark = el("i", { cls: "lock", hidden: true });
  const sides = [0, 1].map(() => el("i", { cls: "aside", hidden: true }));
  root.append(hurt, mark, ...sides, all);

  const was: Record<string, string | number> = {};
  const set = (key: string, value: string | number, run: () => void): void => {
    if (was[key] === value) return;
    was[key] = value;
    run();
  };
  const wide = (key: string, node: HTMLElement, share: number): void => {
    const v = round(max(0, min(1, share)) * 1000) / 10;
    set(key, v, () => (node.style.width = `${v}%`));
  };
  const ghosts = { life: 1, boss: 1, twin: 1 };
  let pages: readonly string[] = [];
  let page = 0;
  let after: (() => void) | undefined;
  let placeFor = 0;
  let toldFor = 0;
  let counted = 0;
  /** Where a point is on the screen, in pixels; false when it is behind. */
  const at = { x: 0, y: 0, ahead: false };
  const project = (x: number, y: number, z: number): void => {
    const { position: p, target: t, fov } = engine.camera;
    let [fx, fy, fz] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
    const l = 1 / (hypot(fx, fy, fz) || 1);
    [fx, fy, fz] = [fx * l, fy * l, fz * l];
    const flat = hypot(fx, fz) || 1e-4;
    const [rx, rz] = [-fz / flat, fx / flat];
    const [ux, uy, uz] = [-fy * (fx / flat), flat, -fy * (fz / flat)];
    const [dx, dy, dz] = [x - p[0]!, y - p[1]!, z - p[2]!];
    const deep = dx * fx + dy * fy + dz * fz;
    const [w, h] = [root.clientWidth, root.clientHeight];
    const k = h / 2 / tan(fov / 2) / max(0.05, abs(deep));
    at.x = w / 2 + (dx * rx + dz * rz) * k;
    at.y = h / 2 - (dx * ux + dy * uy + dz * uz) * k;
    at.ahead = deep > 0.05;
  };
  const turn = (): void => {
    says.replaceChildren(...pageOf(pages[page]!));
    speech.classList.toggle("more", page < pages.length - 1);
  };
  const pageOf = (text: string): Node[] => [
    ...(speaker ? [el("b", {}, speaker)] : []),
    el("span", {}, text),
  ];
  let speaker = "";
  const hud: Hud = {
    get speaking() {
      return pages.length > 0;
    },
    show(on) {
      all.hidden = hurt.hidden = !on;
      if (!on) {
        mark.hidden = true;
        for (const s of sides) s.hidden = true;
      }
    },
    place(name) {
      title.textContent = name;
      title.hidden = false;
      title.classList.remove("in");
      void title.offsetWidth;
      title.classList.add("in");
      placeFor = 3.6;
    },
    tell(head, text, seconds = 4) {
      told.replaceChildren(el("b", {}, head), ...(text ? [el("span", {}, text)] : []));
      told.hidden = false;
      toldFor = seconds;
    },
    speak(who, list, then) {
      speaker = who;
      pages = list;
      page = 0;
      after = then;
      speech.hidden = false;
      turn();
    },
    next() {
      if (pages.length === 0) return false;
      if (++page < pages.length) {
        turn();
        return true;
      }
      pages = [];
      speech.hidden = true;
      const then = after;
      after = undefined;
      then?.();
      return true;
    },
    update(w, dt, using, bellOf) {
      const { p } = w;
      const full = mostLife(p);
      wide("life", life.fill, w.life / full);
      ghosts.life = max(w.life / full, ghosts.life - dt * 0.35);
      wide("lifeGhost", life.ghost, ghosts.life);
      set("lifeLong", full, () => (life.box.style.width = `${min(100, full * 0.62)}%`));
      set("lifeLow", Number(w.life < full * 0.3), () =>
        life.box.classList.toggle("low", w.life < full * 0.3),
      );
      const air = mostBreath(p);
      wide("breath", breath.fill, w.breath / air);
      set("breathLong", air, () => (breath.box.style.width = `${min(100, air * 0.6)}%`));
      set("breathOut", Number(w.breath < 6), () =>
        breath.box.classList.toggle("low", w.breath < 6),
      );
      const most =
        w.mode === "story" || w.mode === "lesson" ? max(w.draughts, mostDraughts(p)) : w.draughts;
      set("drops", `${w.draughts}/${most}/${using}`, () => {
        const cap = CAPS[using].drink;
        drops.replaceChildren(
          ...(cap ? [el("kbd", {}, cap)] : []),
          ...Array.from({ length: most }, (_, i) => el("i", { cls: i < w.draughts ? "" : "gone" })),
        );
        drops.setAttribute("aria-label", `${w.draughts} draughts`);
      });
      const hung = p.hung.filter(Boolean).length > 0;
      const n = Math.floor(w.notes + 0.02);
      set(
        "notes",
        hung ? `${n}/${mostNotes(p)}` : "",
        () =>
        notes.replaceChildren(...(hung ? Array.from({ length: mostNotes(p) }, (_, i) => el("i", { cls: i < n ? "" : "gone" })) : [])), // prettier-ignore
      );
      set("tones", `${p.hung.join()}/${n}/${using}`, () =>
        tones.replaceChildren(
          ...p.hung.flatMap((t, i) => {
            if (!t) return [];
            const cap = CAPS[using].tones[i]!;
            return [el("span", { cls: n >= TONES[t].notes ? "" : "wants" }, cap && el("kbd", {}, cap), `${TONES[t].name} ${TONES[t].notes}`)]; // prettier-ignore
          }),
        ),
      );
      counted += (p.bronze - counted) * min(1, dt * 7);
      if (abs(p.bronze - counted) < 0.6) counted = p.bronze;
      const shown = w.mode === "story" ? String(round(counted)) : "";
      set("bronze", shown, () => {
        bronze.textContent = shown;
        bronze.parentElement!.hidden = !shown;
      });
      const offer =
        w.near && !w.resting && pages.length === 0 && using !== "touch"
          ? offerOf(w, w.near).says
          : "";
      set("near", `${offer}/${using}`, () => {
        near.hidden = !offer;
        if (offer) near.replaceChildren(el("kbd", {}, CAPS[using].use), offer);
      });
      if (placeFor > 0 && (placeFor -= dt) <= 0) title.hidden = true;
      if (toldFor > 0 && (toldFor -= dt) <= 0) told.hidden = true;

      // The great bell that one fights, or both.
      let one: Foe | null = null;
      let two: Foe | null = null;
      if (w.boss)
        for (const f of w.foes)
          if (f.boss === w.boss) {
            if (one) two = f;
            else one = f;
          }
      set("boss", one ? `${one.kind}${two ? two.kind : ""}` : "", () => {
        boss.hidden = !one;
        twinLife.box.hidden = !two;
        if (one)
          bossName.textContent = two
            ? "Prime, who calls, and Compline, who answers"
            : FOES[one.kind].boss!.title;
        ghosts.boss = ghosts.twin = 1;
      });
      if (one) {
        wide("bossLife", bossLife.fill, one.life / one.most);
        ghosts.boss = max(one.life / one.most, ghosts.boss - dt * 0.18);
        wide("bossGhost", bossLife.ghost, ghosts.boss);
        if (two) {
          wide("twinLife", twinLife.fill, two.life / two.most);
          ghosts.twin = max(two.life / two.most, ghosts.twin - dt * 0.18);
          wide("twinGhost", twinLife.ghost, ghosts.twin);
        }
      }
      // Stills of whoever is held, or of the great bell.
      const shows = w.lock?.boss ? w.lock : one;
      const rings = shows ? min(shows.row.stills, Math.floor(shows.stills + 0.05)) : 0;
      set(
        "pips",
        shows ? `${rings}/${shows.row.stills}/${shows.doing === "hushed"}` : "",
        () =>
        pips.replaceChildren(...(shows ? Array.from({ length: shows.row.stills }, (_, i) => el("i", { cls: shows.doing === "hushed" || i < rings ? "" : "gone" })) : [])), // prettier-ignore
      );

      // Marks in the picture: whom one holds in view, and who strikes from outside of it.
      const [vw, vh] = [root.clientWidth, root.clientHeight];
      const { lock } = w;
      const bell = lock ? bellOf(lock) : null;
      if (lock && bell) {
        project(bell[0]!, bell[1]!, bell[2]!);
        mark.hidden = !at.ahead;
        mark.style.translate = `${round(at.x)}px ${round(at.y)}px`;
        mark.classList.toggle("hushed", lock.doing === "hushed");
      } else if (!mark.hidden) mark.hidden = true;
      let used = 0;
      for (const f of w.foes) {
        if (used >= sides.length || !f.now || f.left > 46 || f.left < 0 || f.doing !== "wind")
          continue;
        if (hypot(f.x - w.x, f.z - w.z) > 9 && f.now.shape === "arc") continue;
        const b = bellOf(f);
        if (!b) continue;
        project(b[0]!, b[1]!, b[2]!);
        if (at.ahead && at.x > 20 && at.x < vw - 20) continue;
        const s = sides[used++]!;
        const right = at.ahead ? at.x > vw / 2 : at.x < vw / 2;
        s.hidden = false;
        s.classList.toggle("cracked", f.now.cracked === true);
        s.style.translate = `${right ? vw - 40 : 40}px ${round(vh * 0.52)}px`;
        s.style.setProperty("--r", String(round((0.5 + (f.left / 46) * 1.6) * 100) / 100));
      }
      for (let i = used; i < sides.length; i++) if (!sides[i]!.hidden) sides[i]!.hidden = true;
      const red =
        w.act === "hurt" ? 1 - w.t / 26 : w.life < full * 0.3 && w.act !== "fallen" ? 0.35 : 0;
      set("hurt", round(red * 10), () => (hurt.style.opacity = String(red)));
    },
  };
  return hud;
}
