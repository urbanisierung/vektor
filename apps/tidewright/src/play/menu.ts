/** The pages of the almanac: the beginning, the pack, the tides, the tower, a morning, a break, an end. */
import { isPhone, learned } from "@vektor/shell";
import { type Item, ITEMS, RECIPES, type Recipe, type Tool, TOOLS } from "../core/blocks";
import { RUINS } from "../core/gen";
import { type Card, cards, nameOf, PLACES, type Shelf, today } from "../core/shelf";
import { CHAPTERS, LETTERS, MARKS, NIGHT, RELICS } from "../core/story";
import { nextSpring, type Tide } from "../core/tide";
import type { Mode, Morning, World } from "../core/world";
import { drawChart, metres } from "./chart";
import { el } from "./dom";
import type { Belt } from "./hud";
import { icon } from "./icons";
import { inBelt, title } from "./words";

export const GAME = "tidewright";
export type Page = "make" | "tides" | "tower";
type Row = (Node | false | null)[];
export interface Menu {
  readonly open: boolean;
  /** The pack, the almanac and a morning: E or Escape goes back to the game. */
  readonly light: boolean;
  home(): void;
  pause(): void;
  book(page: Page): void;
  morning(world: World, morning: Morning, go: () => void): void;
  /** After the story, or after the tide of the day. */
  end(world: World, record: boolean): void;
  close(): void;
}
interface Acts {
  readonly world: World;
  readonly belt: Belt;
  /** The island that the title shows, or none. */
  readonly card: Card | null;
  resume(): void;
  begin(): void;
  /** A new island. */
  found(mode: Mode, seed: number): void;
  visit(slot: number): void;
  sink(slot: number): void;
  daily(): void;
  learn(): void;
  keys(): void;
  leave(): void;
  make(recipe: Recipe, times: number): void;
  changed(): void;
  pressed(): void;
}
const WEATHER = { clear: "Clear", haze: "Haze", rain: "Rain", storm: "Storm" } as const;
const MODES: readonly { mode: Mode; name: string; says: string }[] = [
  { mode: "story", name: "Tidewright", says: "The tower, the sea, and a few guests at night." },
  { mode: "quiet", name: "Quiet water", says: "The tower and the sea. Nobody bites, and nobody drowns." },
  { mode: "free", name: "Open hands", says: "Everything there from the start, and you can fly. For building." },
]; // prettier-ignore
const modeName = (mode: Mode): string => MODES.find((m) => m.mode === mode)?.name ?? "";
/** What the ebb of a day lays bare. */
function bares(w: World, { low }: Tide): string {
  const found = RELICS.filter((_, i) => i < 5 && !w.relics.has(i) && low >= RUINS[i]!); // prettier-ignore
  const old = found.length ? ` ${found.length === 1 ? "One ruin that still keeps something" : `${found.length} ruins that still keep something`} can be walked to.` : ""; // prettier-ignore
  return `${low >= 7 ? "The edge of the deep lies bare: copper, coral, wrecked goods." : low >= 5 ? "The reefs and the old village lie bare." : low >= 3 ? "The flats lie bare: clay, amber, driftwood." : "Only the beach grows wider."}${old}`; // prettier-ignore
}

const row = (...nodes: Row): HTMLElement => el("div", { cls: "row" }, ...nodes); // prettier-ignore
const needs = (w: World, r: Recipe): HTMLElement =>
  el(
    "span",
    { cls: "needs" },
    ...(Object.entries(r.of) as [Item, number][]).map(([item, n]) => {
      const have = w.count(item) + (item === "amber" ? w.count("jelly") : 0);
      return el("i", { cls: have < n ? "short" : "", title: title(item) }, icon(item), `${Math.min(have, 999)}/${n}`); // prettier-ignore
    }),
  );
export function createMenu(root: HTMLElement, shelf: Shelf, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let back = (): void => menu.home();
  let light = false;
  let page: Page = "make";
  let filter: "all" | "now" = "all";
  const button = (text: string, run: () => void, cls = ""): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), onclick() { acts.pressed(); run(); } }, text); // prettier-ignore
  const show = (kind: string, ...nodes: (Node | false | null | undefined)[]): void => {
    const top = all.className === `menu ${kind}` && !all.hidden ? plate.scrollTop : 0;
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    light = kind.includes("light");
    plate.scrollTop = top;
    if (!isPhone() && !kind.includes("book")) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true }); // prettier-ignore
  };
  const range = (text: string, key: "sound" | "music" | "turn" | "view", min: number, max: number, step: number): HTMLElement => // prettier-ignore
    el(
      "label",
      { cls: "slider" },
      text,
      el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(shelf[key]), oninput(e) {
        shelf[key] = Number((e.target as HTMLInputElement).value);
        acts.changed();
      } }),
    ); // prettier-ignore
  const settings = (): void =>
    show(
      "",
      el("h2", {}, "Settings"),
      range("Sound", "sound", 0, 1, 0.05),
      range("Music", "music", 0, 1, 0.05),
      range("Turning", "turn", 0.3, 2.5, 0.05),
      range("View", "view", 55, 90, 1),
      el("label", { cls: "tick" }, el("input", { type: "checkbox", checked: shelf.invert, onchange(e) {
        shelf.invert = (e.target as HTMLInputElement).checked;
        acts.changed();
      } }), "Up looks down"), // prettier-ignore
      row(button("Back", () => back(), "play")),
    );
  const found = (): void => {
    back = found;
    let mode: Mode = "story";
    const free = cards().includes(null);
    const field = el("input", { type: "text", maxLength: 24, placeholder: "by chance", autocomplete: "off", spellcheck: false }); // prettier-ignore
    field.setAttribute("aria-label", "A word or number for the island");
    field.addEventListener("keydown", (e) => e.stopPropagation());
    const kinds = MODES.map((m) =>
      el(
        "button",
        { type: "button", cls: `kind ${m.mode === mode ? "on" : ""}`, aria: { pressed: String(m.mode === mode) }, onclick() {
          acts.pressed();
          mode = m.mode;
          for (const [i, k] of kinds.entries()) {
            k.classList.toggle("on", MODES[i] === m);
            k.setAttribute("aria-pressed", String(MODES[i] === m));
          }
        } }, // prettier-ignore
        el("b", {}, m.name),
        el("span", {}, m.says),
      ),
    );
    show(
      "wide",
      el("h2", {}, "A new island"),
      free
        ? el("div", { cls: "kinds" }, ...kinds)
        : el(
            "p",
            {},
            `All ${PLACES} places are taken. Give one of your islands back to the sea first.`,
          ),
      free && el("label", { cls: "seed" }, "Name or number", field),
      free && el("p", { cls: "says" }, "The same word grows the same island, for everybody."),
      row(
        free && button("Land there", () => acts.found(mode, seedFrom(field.value)), "play"),
        !free && button("Your islands", islands, "play"),
        button("Back", menu.home, "quiet"),
      ),
    );
  };
  const islands = (): void => {
    back = islands;
    show(
      "wide",
      el("h2", {}, "Your islands"),
      el(
        "ul",
        { cls: "islands" },
        ...cards().map((c, i) =>
          c
            ? el(
                "li",
                {},
                el("div", {}, el("b", {}, nameOf(c.seed)), el("span", {}, `${modeName(c.mode)}, day ${c.day}. ${c.mode === "free" ? "" : c.chapter >= CHAPTERS.length ? "The bell rings." : `Tower: ${c.chapter} of ${CHAPTERS.length}.`}${c.held > 0 ? ` ${c.held} fields held.` : ""}`)), // prettier-ignore
                button("Go there", () => acts.visit(i), "small"),
                button("Give back", () => sinking(c), "small quiet"),
              )
            : el("li", { cls: "none" }, "Open sea"),
        ),
      ),
      row(button("Back", menu.home, "play")),
    );
  };
  const sinking = (c: Card): void =>
    show(
      "",
      el("h2", {}, `Give ${nameOf(c.seed)} back to the sea?`),
      el("p", {}, `${c.day} ${c.day === 1 ? "day" : "days"} of work would be gone for good.`),
      row(
        button("Keep it", islands, "play"),
        button("Give it back", () => {
          acts.sink(c.slot);
          islands();
        }),
      ),
    );
  // ---- the book: pack, almanac, tower ----
  const tabs = (): HTMLElement =>
    el(
      "nav",
      {},
      ...([["make", "Pack"], ["tides", "Almanac"], ["tower", "The tower"]] as const)
        .filter(([p]) => p !== "tower" || (acts.world.mode !== "free" && acts.world.mode !== "daily"))
        .map(([p, text]) => el("button", { type: "button", cls: `tab ${p === page ? "on" : ""}`, aria: { pressed: String(p === page) }, onclick() { // prettier-ignore
          acts.pressed();
          menu.book(p);
        } }, text)), // prettier-ignore
      button("Close", acts.resume, "small play"),
    ); // prettier-ignore
  const making = (): Node[] => {
    const w = acts.world;
    const { belt } = acts;
    const have = ITEMS.filter((i) => w.count(i) > 0);
    const put = (item: Item): void => {
      if (!inBelt(item)) return;
      acts.pressed();
      const was = belt.items.indexOf(item);
      if (was >= 0) belt.items[was] = belt.items[belt.at]!;
      belt.items[belt.at] = item;
      acts.changed();
      menu.book("make");
    };
    const pack = el(
      "div",
      { cls: "pack" },
      ...have.map(
        (i) =>
        el("button", { type: "button", cls: `thing ${belt.items.includes(i) ? "on" : ""}`, disabled: !inBelt(i), title: title(i), aria: { label: `${title(i)}, ${w.count(i)}` }, onclick: () => put(i) }, icon(i), w.mode === "free" ? null : el("span", {}, String(w.count(i))), el("small", {}, title(i))), // prettier-ignore
      ),
    );
    const tools = [...w.tools].map((t: Tool) => el("i", { title: `${TOOLS[t].name}. ${TOOLS[t].says}` }, icon(t), TOOLS[t].name)); // prettier-ignore
    const rank = (r: Recipe): number => (w.canMake(r) ? 0 : w.has(r) ? 1 : 2);
    const list = RECIPES.filter((r) => !(r.makes in TOOLS && w.tools.has(r.makes as Tool)))
      .filter((r) => filter === "all" || w.canMake(r))
      .map((r, i) => ({ r, i }))
      .toSorted((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
      .map(({ r }) => {
        const can = w.canMake(r);
        const name = r.makes in TOOLS ? TOOLS[r.makes as Tool].name : title(r.makes as Item);
        const missing = r.at && !w.near(r.at) ? `Beside a ${r.at}` : "";
        const some = !(r.makes in TOOLS) && ["plank", "dike", "brick", "thatch", "rooftile", "limewash", "glass", "bridge"].includes(r.makes); // prettier-ignore
        return el(
          "li",
          { cls: can ? "can" : "" },
          el("i", { cls: "what" }, icon(r.makes)),
          el("div", {}, el("b", {}, r.count > 1 ? `${name} × ${r.count}` : name), el("span", {}, r.says), needs(w, r), missing && el("em", {}, missing)), // prettier-ignore
          el(
            "div",
            { cls: "do" },
            el("button", { type: "button", cls: "btn small", disabled: !can, onclick: () => again(r, 1) }, "Make"), // prettier-ignore
            some && el("button", { type: "button", cls: "btn small quiet", disabled: !can, onclick: () => again(r, 5), aria: { label: `Make ${name} five times` } }, "× 5"), // prettier-ignore
          ),
        );
      });
    const again = (r: Recipe, n: number): void => {
      acts.make(r, n);
      menu.book("make");
    };
    return [
      el(
        "div",
        { cls: "two" },
        el(
          "section",
          {},
          el("h3", {}, "What you carry"),
          have.length
            ? pack
            : el("p", { cls: "says" }, "Nothing yet. The beach is full of things."),
          tools.length > 0 && el("p", { cls: "tools" }, ...tools),
          el("p", { cls: "says" }, `Choose something and it lies in place ${belt.at + 1} of your belt.`), // prettier-ignore
        ),
        w.mode !== "free" &&
          el(
            "section",
            {},
            el("h3", {}, "Make", el("button", { type: "button", cls: "btn small quiet", onclick() {
              filter = filter === "all" ? "now" : "all";
              menu.book("make");
            } }, filter === "all" ? "Only what I can now" : "Show everything")), // prettier-ignore
            list.length ? el("ul", { cls: "recipes" }, ...list) : el("p", { cls: "says" }, "Nothing right now."), // prettier-ignore
          ),
      ),
    ];
  };
  const tides = (): Row => {
    const w = acts.world;
    if (w.mode === "daily") return [el("p", {}, `One tide only: down ${metres(w.tide.low)} by noon, up ${metres(w.tide.high)} at night.`)]; // prettier-ignore
    const days = Array.from({ length: 5 }, (_, i) => w.day + i);
    const spring = nextSpring(w.day + 1);
    return [
      el("p", {}, w.great > w.day ? `The great spring tide comes on day ${w.great}. Six metres.` : w.isGreat ? "Tonight the great spring tide comes." : `The next spring tide: day ${spring}.`), // prettier-ignore
      el(
        "ol",
        { cls: "days" },
        ...days.map((d, i) => {
          const t = w.tideFor(d);
          const canvas = el("canvas", { cls: "curve" });
          requestAnimationFrame(() => drawChart(canvas, { tide: t, part: i ? -1 : w.part, feet: null })); // prettier-ignore
          return el(
            "li",
            { cls: `${t.spring ? "spring" : ""} ${d === w.great ? "great" : ""}` },
            el("div", {}, el("b", {}, i === 0 ? "Today" : i === 1 ? "Tomorrow" : `Day ${d}`), el("span", {}, d === w.great ? "Great spring tide" : t.spring ? "Spring tide" : WEATHER[t.weather])), // prettier-ignore
            canvas,
            el("div", {}, el("span", {}, `Up ${metres(t.high)}, down ${metres(t.low)}`)),
            i < 2 ? el("p", {}, bares(w, t)) : null,
          );
        }),
      ),
      w.letters.size > 0 && el("h3", {}, `Letters, ${w.letters.size} of ${LETTERS.length}`),
      el("ul", { cls: "letters" }, ...[...w.letters].toSorted((a, b) => b - a).map((i) => el("li", {}, LETTERS[i]!))), // prettier-ignore
    ];
  };
  const tower = (): Row => {
    const w = acts.world;
    const next = MARKS.find((_, i) => !w.marks.has(i));
    return [
      el(
        "ol",
        { cls: "chapters" },
        ...CHAPTERS.map((c, i) => {
          if (i > w.chapter) return el("li", { cls: "later" }, el("b", {}, i === NIGHT ? "?" : c.title)); // prettier-ignore
          if (i < w.chapter) return el("li", { cls: "done" }, el("b", {}, c.title), el("span", {}, c.done)); // prettier-ignore
          const goods = (Object.keys(c.needs) as Item[]).map((item) => {
            const need = c.needs[item]!;
            return el("i", { cls: w.wants(item) === 0 ? "" : w.count(item) >= w.wants(item) ? "ready" : "short" }, icon(item), `${title(item)} ${need - w.wants(item)}/${need}`); // prettier-ignore
          });
          const old = c.relics.map((r) => el("i", { cls: w.relics.has(r) ? "" : "short" }, `${RELICS[r]!.name}: ${w.relics.has(r) ? "you have it" : `in a ruin ${metres(RUINS[r]!)} below the middle of the tide`}`)); // prettier-ignore
          return el("li", { cls: "now" }, el("b", {}, c.title), el("span", {}, c.says), el("span", { cls: "needs" }, ...goods, ...old)); // prettier-ignore
        }),
      ),
      el("p", {}, `Held dry at the last high water: ${w.heldNow} fields. The most: ${w.heldBest}.`),
      next ? el("p", { cls: "says" }, `${next.says} at ${next.held}.`) : null,
    ];
  };

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    get light() {
      return light;
    },
    home() {
      back = menu.home;
      const { card } = acts;
      const day = shelf.days[today()];
      const fresh = !card || (card.day === 1 && card.chapter === 0 && acts.world.hour < 1200);
      show(
        "home",
        el("h1", {}, "Tidewright"),
        el(
          "p",
          {},
          "Every night the sea comes for your island. Whatever stays dry until morning is yours.",
        ),
        row(
          button(fresh ? "Play" : "Go on", acts.begin, "play"),
          !fresh && el("span", { cls: "says" }, `${nameOf(card.seed)}, day ${card.day}`),
        ),
        row(button("Learn to play", acts.learn, learned(GAME) ? "quiet" : "")),
        row(
          button("Tide of the day", acts.daily),
          el("span", { cls: "says" }, day === undefined ? "The same sea for everybody until midnight" : `Your best today: ${day} fields dry`), // prettier-ignore
        ),
        row(button("Your islands", islands, "quiet"), button("New island", found, "quiet")),
        row(button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")),
      );
    },
    pause() {
      back = menu.pause;
      const w = acts.world;
      show(
        "",
        el("h2", {}, "The sea waits"),
        el("p", { cls: "says" }, w.mode === "daily" ? "The tide of the day" : `${nameOf(w.land.seed)}, day ${w.day}. Your island is kept on this device.`), // prettier-ignore
        row(button("Go on", acts.resume, "play")),
        row(button("Learn to play", acts.learn, "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")), // prettier-ignore
        row(button("Leave", acts.leave)),
      );
    },
    book(to) {
      // What one has just made leaves the page where it was.
      const old = page === to && !all.hidden ? plate.querySelector(".body") : null;
      const top = old?.scrollTop ?? 0;
      page = to;
      const nodes = page === "make" ? making() : page === "tides" ? tides() : tower();
      const body = el("div", { cls: "body" }, ...nodes);
      show("book light", tabs(), body);
      body.scrollTop = top;
    },
    morning(w, m, go) {
      back = () => menu.morning(w, m, go);
      const record = m.held > 0 && m.held >= m.best;
      show(
        "light",
        el("h2", {}, m.great === "won" ? "The bell rang all night" : m.great === "lost" ? "The great tide was stronger" : `Morning of day ${m.day + 1}`), // prettier-ignore
        el("p", {}, `The sea came ${m.high.toFixed(1)} metres high.`),
        el("p", { cls: "total" }, String(m.held), el("em", {}, m.held === 1 ? " field held dry" : " fields held dry", record ? ", more than ever" : "")), // prettier-ignore
        m.held === 0 && el("p", { cls: "says" }, "Ground below the high water counts when a dike keeps it dry. It turns green, and flax grows on it."), // prettier-ignore
        m.washed > 0 && el("p", {}, `It took ${m.washed} loose ${m.washed === 1 ? "piece" : "pieces"} with it.`), // prettier-ignore
        ...m.marks.map((t) => el("p", { cls: "opened" }, t)),
        ...m.found.map((t) => el("p", { cls: "opened" }, `${t}.`)),
        m.great === "lost" && el("p", {}, `${w.greatDry} of 6 stones were dry, and the fire ${w.greatFlame ? "burned" : "went out"}. It comes again on day ${w.great}.`), // prettier-ignore
        el("p", { cls: "says" }, `Today: ${bares(w, w.tide)}`),
        row(button("To the shore", go, "play")),
      );
    },
    end(w, record) {
      back = () => menu.end(w, record);
      if (w.mode === "daily") {
        const held = w.morning?.held ?? 0;
        const said = el("p", { cls: "says", aria: { live: "polite" } });
        const text = `Tidewright, tide of ${today()}: ${held} fields dry at high water.`;
        const share = async (): Promise<void> => {
          try {
            if (isPhone() && navigator.share)
              await navigator.share({ text, url: location.origin + location.pathname }); // prettier-ignore
            else {
              await navigator.clipboard.writeText(
                `${text}\n${location.origin}${location.pathname}`,
              );
              said.textContent = "Copied.";
            }
          } catch (e) {
            if ((e as Error).name !== "AbortError") said.textContent = text;
          }
        };
        show(
          "",
          el("h2", {}, "The tide of the day is over"),
          el("p", { cls: "total" }, String(held), el("em", {}, held === 1 ? " field dry at high water" : " fields dry at high water")), // prettier-ignore
          el("p", { cls: "says" }, record ? "Your best today." : `Your best today: ${shelf.days[today()] ?? held}.`), // prettier-ignore
          row(button("Once more", acts.daily, "play"), button("Tell a friend", () => void share()), button("Menu", acts.leave, "quiet")), // prettier-ignore
          said,
        );
        return;
      }
      show(
        "wide",
        el("h2", {}, "You are the tidewright"),
        el("p", {}, `The great spring tide came six metres high and went home again. ${w.greatDry} tide stones stayed dry, and the bell rang until morning.`), // prettier-ignore
        el("p", { cls: "letter" }, "“Then the light on the tower was lit, and we saw it from the other side of the sound. We are coming back, with all our hens. Jory”"), // prettier-ignore
        el(
          "p",
          {},
          `${w.day - 1} days, ${w.heldBest} fields held, ${w.letters.size} of ${LETTERS.length} letters found.`,
        ),
        el(
          "p",
          { cls: "says" },
          "The island stays yours. The sea keeps its rhythm, and there is always more ground to win.",
        ),
        row(button("Stay", acts.resume, "play"), button("Menu", acts.leave, "quiet")),
      );
    },
    close() {
      all.hidden = true;
      light = false;
    },
  };
  return menu;
}
/** A number stays one, a word becomes one, nothing is chance. */
export function seedFrom(text: string): number {
  const t = text.trim().toLowerCase();
  if (!t) return Math.floor(Math.random() * 2 ** 31);
  if (/^\d{1,9}$/.test(t)) return Number(t);
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0) % 2 ** 31;
}
