/** The menu, the pause and the result: one box over the picture. */
import { learned } from "@vektor/shell";
import { PAINT } from "../cars";
import { CITIES } from "../cities";
import { clock } from "./clock";
import type { Ghost } from "./ghost";
import type { Saved } from "./save";

export type Page = "menu" | "pause" | "result" | null;
export interface Result {
  place: number;
  count: number;
  time: number;
  greens: number;
  lights: number;
  best: boolean;
  /** Names and times in the order over the line; 0 for those under way. */
  table: { name: string; time: number; own: boolean }[];
}
export interface Panel {
  show(page: Page, result?: Result): void;
}
export interface PanelActions {
  saved: Saved;
  /** Its place in `CITIES`. */
  city: number;
  /** Off to another city. */
  travel(city: number): void;
  changed(): void;
  start(): void;
  resume(): void;
  menu(): void;
  /** "Learn to play". */
  learn(): void;
  /** The lesson is on. */
  learning(): boolean;
  /** The page of keys. */
  keys(): void;
  /** Link to the last drive. */
  link(): string;
  /** From the link one came by. */
  rival: Ghost | null;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const LEVELS = ["Easy", "Fair", "Fast"] as const;
const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th"] as const;
export const ordinal = (place: number): string => ORDINAL[place - 1] ?? `${place}th`;

export function createPanel(root: HTMLElement, act: PanelActions): Panel {
  const { saved } = act;
  const box = el("section", { className: "gw-panel", hidden: true });
  root.append(box);
  const button = (text: string, run: () => void, main = false, more = ""): HTMLButtonElement =>
    el("button", {
      type: "button",
      textContent: text,
      className: main ? "main" : more,
      onclick: run,
    });

  const cities = (): HTMLElement => {
    const row = el("div", { className: "gw-cities" });
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "City");
    row.append(
      ...CITIES.map(({ name }, i) => {
        const b = button(name, () => {
          if (i !== act.city) act.travel(i);
        });
        b.setAttribute("aria-pressed", String(i === act.city));
        return b;
      }),
    );
    return row;
  };
  const options = (): Node[] => {
    const level = el("div", { className: "gw-choice" });
    level.setAttribute("role", "group");
    level.setAttribute("aria-label", "Rivals");
    const buttons = LEVELS.map((name, i) =>
      button(name, () => {
        saved.level = i;
        act.changed();
        mark();
      }),
    );
    const mark = (): void =>
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === saved.level)));
    mark();
    level.append(...buttons);
    const volume = el("input", {
      type: "range",
      min: "0",
      max: "1",
      step: "0.05",
      value: String(saved.volume),
      oninput: () => {
        saved.volume = Number(volume.value);
        act.changed();
      },
    });
    const name = el("input", {
      type: "text",
      maxLength: 16,
      value: saved.name,
      placeholder: "Name on your ghost",
      autocomplete: "off",
      oninput: () => {
        saved.name = name.value;
        act.changed();
      },
    });
    return [
      el("label", {}, "Rivals", level),
      el("label", {}, "Sound", volume),
      el("label", {}, "Your name", name),
    ];
  };
  const credit = (): HTMLElement =>
    el("a", {
      className: "gw-credit",
      href: "https://www.openstreetmap.org/copyright",
      target: "_blank",
      rel: "noopener",
      textContent: "© OpenStreetMap contributors, Overture Maps Foundation",
    });
  const share = (): HTMLButtonElement => {
    const say = (text: string): void => void (b.textContent = text);
    const b = button("Copy a link to this drive", () => {
      const link = act.link();
      const nav = navigator as Partial<Navigator>;
      if (matchMedia("(pointer: coarse)").matches && nav.share)
        nav.share({ title: "Green Wave", url: link }).catch(() => {});
      else if (nav.clipboard)
        nav.clipboard.writeText(link).then(
          () => say("Copied. Whoever opens it races your ghost"),
          () => prompt("The link", link),
        );
      else prompt("The link", link);
    });
    return b;
  };

  const pages = {
    menu: (): Node[] => [
      el("h1", {}, "Green ", el("em", {}, "Wave")),
      cities(),
      el(
        "p",
        {},
        `${CITIES[act.city]!.way}, at night. Pass a light while it is green and it charges your boost. At red somebody crosses.`,
      ),
      ...(act.rival
        ? [
            el(
              "p",
              { className: "gw-ghost" },
              `You race the ghost of ${act.rival.name || "a friend"}: ${clock(act.rival.time)}, ${act.rival.greens} greens.`,
            ),
          ]
        : saved.bests[act.city]
          ? [
              el(
                "p",
                { className: "gw-ghost" },
                `Your best: ${clock(saved.bests[act.city]!.time)}.`,
              ),
            ]
          : []),
      button("Race", act.start, true),
      button("Learn to play", act.learn, false, learned("greenwave") ? "" : "first"),
      ...options(),
      button("All keys", act.keys),
      credit(),
    ],
    pause: (): Node[] => [
      el("h2", { textContent: "Paused" }),
      button("Go on", act.resume, true),
      ...(act.learning()
        ? [button("All keys", act.keys), button("End lesson", act.menu)]
        : [
            button("Start again", act.start),
            button("Learn to play", act.learn),
            button("All keys", act.keys),
            button("Menu", act.menu),
          ]),
      ...options(),
      credit(),
    ],
    result: (r: Result): Node[] => [
      el("h2", { textContent: `${ordinal(r.place)} of ${r.count}` }),
      el(
        "p",
        { className: "gw-time" },
        el("b", { textContent: clock(r.time) }),
        r.best ? " your best" : "",
      ),
      el("p", {}, `${r.greens} of ${r.lights} lights on green.`),
      el(
        "ol",
        {},
        ...r.table.map(({ name, time, own }) =>
          el(
            "li",
            { className: own ? "own" : "" },
            name,
            el("span", { textContent: time > 0 ? clock(time) : "on the road" }),
          ),
        ),
      ),
      button("Race again", act.start, true),
      share(),
      button("Menu", act.menu),
    ],
  };

  return {
    show(page, result) {
      box.hidden = page === null;
      if (page === null) return;
      box.className = `gw-panel ${page}`;
      box.replaceChildren(...(page === "result" ? pages.result(result!) : pages[page]()));
      box.scrollTop = 0;
      // Enter starts, without a ring around the button on a phone.
      box.querySelector<HTMLButtonElement>("button.main")?.focus({ preventScroll: true });
    },
  };
}
/** By car. */
export const NAMES = PAINT.map(({ name }) => name);
