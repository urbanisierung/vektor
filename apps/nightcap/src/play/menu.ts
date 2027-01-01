/** The beginning, the town with its forty-five nights, a break, and what became of a night. */
import { isPhone, learned } from "@vektor/shell";
import { Chance, seedOf } from "../core/chance";
import { FOLK, stars } from "../core/folk";
import { count, done, doneIn, fresh, type Kept, MARK, MARKS, next, open, openPart, type Outcome, today } from "../core/keep"; // prettier-ignore
import type { Level } from "../core/level";
import { LEVELS } from "../core/levels";
import type { Built } from "../core/link";
import { DREAMS } from "../core/tuning";
import type { World } from "../core/world";
import { COLOURS, css, svg } from "../look/icons";
import { el } from "./dom";
import { GAME } from "./learn";
import { dayWords, DREAM_WORDS, MARK_WORDS, PARTS, plural, verdict } from "./words";

export interface MenuActs {
  play(level: number): void;
  day(): void;
  friend(): void;
  learn(): void;
  keys(): void;
  build(): void;
  resume(): void;
  again(): void;
  /** One way through it, played before one's eyes. */
  show(): void;
  /** Back to the moment before it went wrong. */
  mend(): void;
  leave(): void;
  changed(): void;
  pressed(page?: boolean): void;
}
export interface Menu {
  readonly open: boolean;
  /** Esc: one page back. False when there is none. */
  back(): boolean;
  close(): void;
  home(): void;
  town(part?: number): void;
  pause(level: Level, number: number): void;
  results(what: { world: World; outcome: Outcome; number: number; day: string | null; built: Built | null; shown: boolean }): void; // prettier-ignore
}

const row = (...all: (Node | null | false)[]): HTMLElement => el("div", { cls: "row" }, ...all);

/** Three stars of the night: crescent for all home, closed eye for nobody woken, dot for few dreams. */
const marks = (got: number, names = false, now = 0): HTMLElement =>
  el(
    "ul",
    { cls: `marks ${names ? "named" : ""}`, aria: { label: `${count(got)} of 3 marks` } },
    ...MARK_WORDS.map(
      ({ bit, name, short }) =>
      el("li", { cls: `${short} ${got & bit ? "on" : ""} ${now & bit ? "new" : ""}`, title: name }, el("i"), names && name), // prettier-ignore
    ),
  );

/** The dreams of a level, with names. */
const dreams = (level: Level): HTMLElement =>
  el(
    "ul",
    { cls: "list" },
    ...DREAMS.filter((d) => (level.stock[d] ?? 0) > 0).map((d) => {
      const pic = el("i");
      pic.innerHTML = svg(d, 22);
      pic.style.color = css(COLOURS[d]);
      return el("li", {}, pic, el("span", {}, el("b", {}, DREAM_WORDS[d].name), ` ${DREAM_WORDS[d].does}`)); // prettier-ignore
    }),
  );

export function createMenu(
  root: HTMLElement,
  kept: Kept,
  friend: Built | null,
  acts: MenuActs,
): Menu {
  // prettier-ignore
  const menu = el("div", { cls: "menu", hidden: true, role: "dialog", aria: { modal: "true" } });
  root.append(menu);
  let behind: (() => void) | null = null;
  const show = (cls: string, title: string, ...inside: (Node | string | null | false)[]): void => {
    menu.className = `menu ${cls}`;
    menu.setAttribute("aria-label", title);
    const plate = el("div", { cls: "plate" }, ...inside);
    menu.replaceChildren(plate);
    menu.hidden = false;
    plate.scrollTop = 0;
    menu.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
  };
  const btn = (text: string | Node, run: () => void, cls = "", first = false): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`, data: first ? { first: "" } : {}, onclick: () => { acts.pressed(); run(); } }, text); // prettier-ignore

  const home = (): void => {
    behind = null;
    const at = next(kept);
    const level = LEVELS[at]!;
    const begun = doneIn(kept, 0) > 0;
    const day = today();
    const all = LEVELS.reduce((n, _, i) => n + Number(done(kept, i)), 0);
    show(
      "home",
      "Nightcap",
      el("h1", {}, "Night", el("em", {}, "cap")),
      el("p", { cls: "lead" }, "The whole town is walking in its sleep. Bring it to bed, and wake nobody."), // prettier-ignore
      friend && btn(`Play "${friend.name || "A night without a name"}"`, acts.friend, "main", true),
      friend && el("p", { cls: "small" }, "Somebody built this night and sent you its link."),
      learned(GAME) || begun
        ? btn(el("span", {}, begun ? "Go on: " : "Begin: ", el("b", {}, level.name)), () => acts.play(at), friend ? "" : "main", !friend) // prettier-ignore
        : btn("Learn to play", acts.learn, friend ? "" : "main", !friend),
      row(
        !(learned(GAME) || begun) && btn(`Begin: ${level.name}`, () => acts.play(0)),
        btn(el("span", {}, `Tonight, ${dayWords(day)}`, kept.days[day] ? marks(kept.days[day]) : null), acts.day), // prettier-ignore
        btn("The town", () => town()),
        btn("Build a night", acts.build),
      ),
      row(
        (learned(GAME) || begun) && btn("Learn to play", acts.learn, "plain"),
        btn(isPhone() ? "Fingers" : "Keys", acts.keys, "plain"),
        btn("Settings", settings, "plain"),
      ),
      all > 0 &&
        el("p", { cls: "small" }, `${kept.home.length} of ${FOLK.length} are in their own beds.`),
    );
  };

  /** A house of the street, as wide and high as its number says, its windows lit by marks. */
  const houseOf = (i: number): SVGElement => {
    const level = LEVELS[i]!;
    const chance = new Chance(seedOf(level.id) + 3);
    const h = 52 + chance.below(34);
    const [wall, roof] = [chance.one(["#6d5f7c", "#7d5a5e", "#5c6b8c", "#80705c", "#587277"]), chance.one([14, 22, 30])]; // prettier-ignore
    const got = kept.marks[level.id] ?? 0;
    const y = 120 - h;
    const pane = (x: number, top: number, on: boolean, w = 11, high = 15): string =>
      `<rect x="${x}" y="${top}" width="${w}" height="${high}" rx="1.5" fill="${on ? "#ffcf6e" : "#1c2448"}"/><path d="M${x + w / 2} ${top}v${high}M${x} ${top + high / 2}h${w}" stroke="${wall}" stroke-width="1.3"/>`; // prettier-ignore
    const box = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    box.setAttribute("viewBox", "0 0 72 122");
    box.setAttribute("aria-hidden", "true");
    const [a, b, c] = MARKS.map((m) => (got & m) > 0);
    box.innerHTML = `<rect x="50" y="${y - roof * 0.75}" width="8" height="${roof}" fill="#4a4060"/>
      <path d="M6 ${y}h60v${h}H6z" fill="${wall}"/><path d="M1 ${y + 2}L36 ${y - roof}L71 ${y + 2}z" fill="#dfe7ff"/><path d="M8 ${y + 2}L36 ${y - roof + 9}L64 ${y + 2}z" fill="${wall}"/>
      ${pane(12, y + 9, a!)}${pane(30.5, y + 9, b!)}${pane(49, y + 9, c!)}
      <path d="M28 120V${104}a8 8 0 0 1 16 0V120z" fill="${got ? "#ff9d4a" : "#2a2744"}"/><path d="M0 119q18-5 36-2t36-1v6H0z" fill="#eef3ff"/>`; // prettier-ignore
    return box;
  };
  let shownPart = -1;
  const town = (part = shownPart < 0 ? LEVELS[next(kept)]!.part : shownPart, chosen = -1): void => {
    shownPart = part;
    behind = home;
    const first = LEVELS.findIndex((l) => l.part === part);
    const here = LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => l.part === part);
    const isOpen = openPart(kept, part);
    if (chosen < 0) {
      const n = next(kept);
      chosen = LEVELS[n]!.part === part ? n : first;
    }
    const level = LEVELS[chosen]!;
    const got = kept.marks[level.id] ?? 0;
    const people = stars(chosen).filter((p) => kept.home.includes(p));
    show(
      "town",
      "The town",
      el(
        "div",
        { cls: "tabs", role: "tablist" },
        ...PARTS.map((p, i) =>
          el(
            "button",
            { type: "button", role: "tab", cls: openPart(kept, i) ? "" : "shut", aria: { selected: String(i === part) }, onclick: () => { acts.pressed(true); town(i); } }, // prettier-ignore
            p.name,
            el("small", {}, `${doneIn(kept, i)} of 9`),
          ),
        ),
      ),
      el(
        "div",
        { cls: "street" },
        ...here.map(({ l, i }) =>
          el(
            "button",
            {
              type: "button",
              cls: open(kept, i) ? "" : "shut",
              disabled: !open(kept, i),
              aria: { pressed: String(i === chosen), label: `${i - first + 1}. ${l.name}, ${count(kept.marks[l.id] ?? 0)} of 3 marks` }, // prettier-ignore
              onclick: () => {
                if (i === chosen) return acts.play(i);
                acts.pressed();
                town(part, i);
              },
            },
            houseOf(i),
            el("b", {}, String(i - first + 1)),
          ),
        ),
      ),
      el(
        "div",
        { cls: "level" },
        el(
          "div",
          {},
          el("h2", {}, isOpen ? level.name : PARTS[part]!.name),
          el("p", {}, isOpen ? level.says : `Opens when six nights in ${PARTS[part - 1]?.name} are done.`), // prettier-ignore
          people.length > 0 && el("p", { cls: "folk" }, ...people.slice(0, 2).map((p) => el("span", {}, `${FOLK[p]!.name}, ${FOLK[p]!.trade}, ${FOLK[p]!.morning} `))), // prettier-ignore
        ),
        marks(got, true),
      ),
      row(
        isOpen && open(kept, chosen) && btn(got ? "Play again" : "Play", () => acts.play(chosen), "main", true), // prettier-ignore
        btn("Back", home, "plain", !isOpen),
      ),
    );
    document.querySelector(".tabs [aria-selected=true]")?.scrollIntoView({ inline: "center", block: "nearest" }); // prettier-ignore
  };

  const slider = (name: string, key: "sound" | "music"): HTMLElement => {
    const input = el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[key]), aria: { label: name } }); // prettier-ignore
    input.addEventListener("input", () => {
      kept[key] = Number(input.value);
      acts.changed();
    });
    return el("label", { cls: "slide" }, el("span", {}, name), input);
  };
  const settings = (): void => {
    behind = home;
    let sure = false;
    const erase = btn("Forget everything", () => {
      if (!sure) {
        sure = true;
        erase.textContent = "Really forget all nights?";
        return;
      }
      const { sound, music } = kept;
      Object.assign(kept, fresh(), { sound, music });
      acts.changed();
      home();
    });
    show(
      "",
      "Settings",
      el("h2", {}, "Settings"),
      slider("Sounds", "sound"),
      slider("Lullaby and snores", "music"),
      row(btn("Back", home, "main", true), erase),
    );
  };

  return {
    get open() {
      return !menu.hidden;
    },
    back() {
      if (menu.hidden || !behind) return false;
      behind();
      return true;
    },
    close() {
      menu.hidden = true;
      behind = null;
    },
    home,
    town,
    pause(level, number) {
      behind = null;
      show(
        "",
        "A break",
        el("h2", {}, level.name),
        el("p", { cls: "small" }, level.says),
        dreams(level),
        btn("Go on", acts.resume, "main", true),
        row(
          btn("From the beginning", acts.again),
          number >= 0 && btn("Show me a way", acts.show),
          btn(isPhone() ? "Fingers" : "Keys", acts.keys),
          btn("Leave", acts.leave, "plain"),
        ),
      );
    },
    results({ world, outcome, number, day, built, shown }) {
      behind = null;
      const { level } = world;
      const won = outcome.marks > 0;
      const following = number >= 0 && number + 1 < LEVELS.length ? number + 1 : -1;
      const goes = won && following >= 0 && open(kept, following);
      const face = outcome.faces[0];
      show(
        "results",
        "The night is over",
        el("p", { cls: "small" }, day ? `Tonight, ${dayWords(day)}` : level.name),
        el("h2", {}, shown ? "That was one way" : verdict(outcome.marks, world.home, world.count)),
        el("p", {}, `${world.home} of ${world.count} home, ${world.woken === 0 ? "nobody woken" : `${world.woken} woken`}, ${plural(world.used, "dream")}.`, !won ? ` ${level.need} have to come home.` : ""), // prettier-ignore
        won && !shown && marks(outcome.marks, true, outcome.fresh),
        !shown && won && !(outcome.marks & MARK.few) && el("p", { cls: "small" }, `It can be done with ${plural(level.par, "dream")}.`), // prettier-ignore
        ...outcome.faces.map((p) => el("p", { cls: "folk" }, el("b", {}, FOLK[p]!.name), `, ${FOLK[p]!.trade}, ${FOLK[p]!.bed}`)), // prettier-ignore
        outcome.part >= 0 && el("p", { cls: "opens" }, `${PARTS[outcome.part]!.name} is open now.`),
        number === LEVELS.length - 1 && won && !shown && el("p", { cls: "opens" }, "That was the last one. Every bed in the town is warm. Good night."), // prettier-ignore
        row(
          goes && !shown && btn("Next night", () => acts.play(following), "main", true),
          !won && !shown && world.lost > 0 && btn("Back to before it went wrong", acts.mend, "main", true), // prettier-ignore
          btn(shown ? "Now I" : "Again", acts.again, goes || (!won && !shown) ? "" : "main", !goes && (won || shown)), // prettier-ignore
          number >= 0 && btn("The town", () => town(level.part), "plain"),
          number < 0 && btn(built ? "Leave" : "To the beginning", acts.leave, "plain"),
        ),
        face !== undefined && el("p", { cls: "small" }, `${kept.home.length} of ${FOLK.length} are in their own beds.`), // prettier-ignore
      );
    },
  };
}
