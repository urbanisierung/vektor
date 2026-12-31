/** The title, the games that were begun, the journal, the archive, the settings, a break, and the end. */
import { isPhone, learned } from "@vektor/shell";
import { before, chapter, type Kept, type Saved, today, unpack, pack } from "../core/keep";
import { customer, THINGS } from "../core/people";
import { MARBLES } from "../core/marbles";
import type { State } from "../core/rules";
import { STORY } from "../core/story";
import { BACK, caseFor, inFull } from "./counter";
import { el } from "./dom";
import { TAG } from "./icons";
import { GAME } from "./learn";

export interface Menu {
  readonly open: boolean;
  home(): void;
  pause(): void;
  journal(state: State): void;
  archive(): void;
  end(saved: Saved): void;
  /** What Escape does. */
  back(): void;
  close(): void;
}
interface Acts {
  /** Goes on with a game. */
  play(slot: number): void;
  fresh(slot: number): void;
  daily(date: string): void;
  learn(): void;
  keys(): void;
  resume(): void;
  leave(): void;
  changed(): void;
  pressed(): void;
  /** After the end, back to the office. */
  after(): void;
}
/** "1 h 12 min" */
export function lasted(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const row = (...nodes: (Node | false)[]): HTMLElement => el("div", { cls: "row" }, ...nodes);

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();
  let escape: (() => void) | null = null;
  const button = (text: string, run: () => void, cls = ""): HTMLButtonElement =>
    el(
      "button",
      {
        type: "button",
        cls: `btn ${cls}`.trim(),
        onclick() {
          acts.pressed();
          run();
        },
      },
      text,
    );
  const show = (kind: string, back: () => void, ...nodes: (Node | false | null)[]): void => {
    escape = back;
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const slider = (name: "sound" | "music" | "voices", text: string): HTMLElement =>
    el("label", { cls: "slider" }, el("span", {}, text), el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[name]), oninput(e) {
      kept[name] = Number((e.target as HTMLInputElement).value);
      acts.changed();
    } })); // prettier-ignore
  const choice = (name: "speed" | "size", text: string, words: readonly string[]): HTMLElement => {
    const buttons = words.map((w, i) =>
      button(w, () => {
        kept[name] = i;
        acts.changed();
        buttons.forEach((b, k) => {
          b.classList.toggle("on", k === i);
          b.setAttribute("aria-pressed", String(k === i));
        });
      }, "pick")); // prettier-ignore
    buttons.forEach((b, k) => {
      b.classList.toggle("on", k === kept[name]);
      b.setAttribute("aria-pressed", String(k === kept[name]));
    });
    return el("div", { cls: "slider" }, el("span", {}, text), el("div", { cls: "picks" }, ...buttons)); // prettier-ignore
  };
  const settings = (): void =>
    show("", () => from(), el("h2", {}, "Settings"), slider("sound", "Sound"), slider("music", "Music"), slider("voices", "Voices"), choice("speed", "Lines go on", ["slowly", "normally", "fast", "on a click"]), choice("size", "Text", ["normal", "large", "very large"]), row(button("Back", () => from(), "play"))); // prettier-ignore
  const started = (): number => kept.games.findIndex((g) => g === null);
  const games = (): void => {
    const cards = kept.games.map((g, i) => {
      if (!g)
        return el("li", { cls: "empty" }, el("b", {}, `Drawer ${i + 1}`), el("span", {}, "Empty. It smells of cedar."), row(button("New game", () => acts.fresh(i), "quiet"))); // prettier-ignore
      let sure = false;
      const clear = button("Clear", () => {
        if (sure) {
          kept.games[i] = null;
          if (kept.slot === i) kept.slot = Math.max(0, kept.games.findIndex(Boolean));
          acts.changed();
          games();
          return;
        }
        sure = true;
        clear.textContent = "Really clear it?";
      }, "quiet"); // prettier-ignore
      return el(
        "li",
        { cls: i === kept.slot ? "on" : "" },
        el("b", {}, `Drawer ${i + 1}: ${chapter(g.state)}`),
        el("span", {}, `${upper(STORY.scenes.get(g.state.at)!.name)}. ${lasted(g.time)}, last on ${inFull(g.when)}.`), // prettier-ignore
        row(
          button("Go on", () => acts.play(i), "quiet"),
          started() >= 0 && button("Copy", () => {
            kept.games[started()] = unpack(pack(g));
            acts.changed();
            games();
          }, "quiet"), // prettier-ignore
          clear,
        ),
      );
    });
    show("wide", () => from(), el("h2", {}, "Four drawers"), el("p", {}, "The game is kept after every step. A copy keeps a moment that you like."), el("ul", { cls: "games" }, ...cards), row(button("Back", () => from(), "play"))); // prettier-ignore
  };
  const more = (): HTMLElement =>
    row(button("Games", games, "quiet"), button("Settings", settings, "quiet"), button("Keys", acts.keys, "quiet")); // prettier-ignore
  const fresh = (): void => {
    const free = started();
    if (free >= 0) acts.fresh(free);
    else games();
  };
  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      const now = kept.games[kept.slot];
      const day = kept.days[today()];
      const logo = el("div", { cls: "logo" });
      logo.innerHTML = TAG;
      logo.append(el("h1", {}, "Lost ", el("em", {}, "Property")));
      show(
        "home",
        () => {},
        logo,
        el("p", {}, "At the end of the line there is an office where everything arrives that anybody has ever lost. Tempers. Voices. The thread. You begin today."), // prettier-ignore
        row(
          now ? button("Go on", () => acts.play(kept.slot), "play") : button("Begin", fresh, "play"), // prettier-ignore
          button("Today's lost item", () => acts.daily(today())),
          button("Learn to play", acts.learn, learned(GAME) ? "quiet" : ""),
        ),
        el("p", { cls: "says" }, now ? `${chapter(now.state)}, ${STORY.scenes.get(now.state.at)!.name}. ` : "", day ? "Today's case is closed. Tomorrow somebody else will have lost something." : "Somebody is waiting at the counter with today's lost item."), // prettier-ignore
        row(now !== null && now !== undefined && button("New game", fresh, "quiet"), Object.keys(kept.days).length > 0 && button("Older cases", menu.archive, "quiet"), ...more().children as unknown as HTMLElement[]), // prettier-ignore
      );
    },
    pause() {
      from = menu.pause;
      show("", acts.resume, el("h2", {}, "Back in five minutes"), el("p", {}, "The sign hangs in the window. Everything is kept."), row(button("Go on", acts.resume, "play"), button("To the title", acts.leave)), more()); // prettier-ignore
    },
    journal(state) {
      from = () => menu.journal(state);
      const pages = state.notes.toReversed().map((id) => {
        const note = STORY.notes.get(id)!;
        return el("section", {}, el("h3", {}, note.name), ...note.takes[0]!.map((b) => el("p", {}, b.kind === "say" ? b.text : ""))); // prettier-ignore
      });
      const book = el("div", { cls: "pages" }, ...pages);
      book.tabIndex = 0;
      show("journal", acts.resume, el("h2", {}, "What happened"), book, row(button("Close", acts.resume, "play"))); // prettier-ignore
    },
    archive() {
      from = menu.archive;
      const days = Array.from({ length: BACK }, (_, i) => before(today(), i));
      const solved = days.filter((d) => kept.days[d]).length;
      show(
        "wide",
        menu.home,
        el("h2", {}, "The ledger"),
        el("p", {}, `The cases of the last ${BACK} days. ${solved === 0 ? "None is closed yet." : `${solved} closed.`} Mondays are easy, Sundays are not.`), // prettier-ignore
        el(
          "ul",
          { cls: "days" },
          ...days.map((d) => {
            const done = kept.days[d];
            const c = caseFor(d);
            return el("li", {}, el("button", { type: "button", cls: done ? "done" : "", onclick() {
              acts.pressed();
              acts.daily(d);
            } }, el("b", {}, inFull(d)), el("span", {}, done ? `${customer(c).name}: ${THINGS[c.thing]![0]}. ${done.tries === 1 ? "First go" : `${done.tries} goes`}` : customer(c).name))); // prettier-ignore
          }),
        ),
        row(button("Back", menu.home, "play")),
      );
    },
    end(saved) {
      from = () => menu.end(saved);
      const { state, time } = saved;
      const topics = [...state.facts].filter((f) => f.startsWith("t.")).length;
      show(
        "wide end",
        acts.after,
        el("h2", {}, "It is the first of January"),
        el("p", {}, "Tomorrow has been handed back to everybody it belonged to. No signature was required."), // prettier-ignore
        el("dl", {}, ...([["Time at the counter", lasted(time)], ["Questions asked", String(topics)], ["Pages in the journal", String(state.notes.length)], ["Marbles found", `${state.marbles.size} of ${MARBLES.length}`]] as const).flatMap(([a, b]) => [el("dt", {}, a), el("dd", {}, b)])), // prettier-ignore
        el("p", {}, "The town stays open. There are marbles lying about, people who still have something to say, and every day somebody new at the counter."), // prettier-ignore
        row(button("Back to the office", acts.after, "play"), button("Today's lost item", () => acts.daily(today())), button("To the title", acts.leave, "quiet")), // prettier-ignore
      );
    },
    back: () => escape?.(),
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
