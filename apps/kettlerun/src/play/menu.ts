/** The enamel sign: levels, how to play, settings, pause and results. */
import { isPhone } from "@vektor/shell";
import type { Level } from "../core/level";
import { LEVELS } from "../core/levels";
import { el } from "./dom";
import { type Best, clock, type Kept } from "./keep";

export interface Menu {
  readonly open: boolean;
  /** With the level that is loaded: the picture behind is its beginning. */
  home(): void;
  pause(): void;
  results(run: Best & { falls: number; all: number; record: boolean }): void;
  close(): void;
}
interface Acts {
  /** Begins or goes on. */
  play(): void;
  again(): void;
  /** Another level is another page. */
  go(level: Level["id"], start: boolean): void;
  changed(): void;
  pressed(): void;
}

const SAYS: Readonly<Record<Level["id"], string>> = {
  garden: "Morning in the garden",
  cellar: "Candles and barrels",
  roof: "Evening wind",
  glass: "Leaves and snapping plants",
  clock: "Cogs and pendulums",
  harbour: "A rainy night",
  frost: "Ice and snowballs",
  train: "Home over the wagons",
};

/** What Tilly finds at the end of a level that ends a story. */
const ENDS: Partial<Record<Level["id"], string>> = {
  roof: "Home! But the tea tin is empty.",
  train: "Home, with tea at last.",
};

const sugar = (bits: number): HTMLElement =>
  el(
    "span",
    {
      cls: "sugar",
      role: "img",
      aria: { label: `${[0, 1, 2].filter((i) => bits & (1 << i)).length} of 3 sugar cubes` },
    },
    ...[0, 1, 2].map((i) => el("i", { cls: bits & (1 << i) ? "on" : "" })),
  );

const row = (...nodes: Node[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
const line = (key: string, text: string): HTMLElement =>
  el("li", {}, el("b", {}, key), el("span", {}, text));

export function createMenu(root: HTMLElement, level: Level, kept: Kept, acts: Acts): Menu {
  const sign = el("div", { cls: "sign" });
  const all = el("div", { cls: "menu", hidden: true }, sign);
  root.append(all);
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
  const show = (...nodes: (Node | false)[]): void => {
    sign.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.hidden = false;
    sign.scrollTop = 0;
    if (!isPhone()) sign.querySelector<HTMLElement>(".play")?.focus();
  };
  let from = (): void => menu.home();

  const levels = (): HTMLElement =>
    el(
      "div",
      { cls: "levels" },
      ...LEVELS.map((l, i) => {
        const best = kept.best[l.id];
        const mine = l.id === level.id;
        return el(
          "button",
          {
            type: "button",
            cls: `level ${l.id}${mine ? " mine" : ""}`,
            aria: { pressed: String(mine) },
            onclick() {
              acts.pressed();
              if (mine) acts.play();
              else acts.go(l.id, true);
            },
          },
          el("b", {}, `${i + 1}. ${l.name}`),
          el("span", {}, best ? `Best ${clock(best.time)}` : SAYS[l.id]),
          sugar(best?.sugar ?? 0),
        );
      }),
    );

  const how = (): void => {
    const phone = isPhone();
    show(
      el("h2", {}, "How to play"),
      el(
        "ul",
        { cls: "keys" },
        line(phone ? "Left thumb" : "A D or arrows", "Run."),
        line(
          phone ? "Jump" : "Space",
          "Jump. Hold it to jump higher. Once more in the air: a puff of steam.",
        ),
        line(
          phone ? "Steam" : "Shift",
          "Burst forward. It blows enemies away, spins pinwheels and breaks jars.",
        ),
        line(phone ? "Pull down" : "S or down", "In the air: come down hard and break pots."),
      ),
      el(
        "p",
        {},
        "Water is your health and your steam. A little dew comes back by itself, drops bring more. Fill the tank and you boil: for seven seconds nothing can hurt you.",
      ),
      !phone && el("p", {}, "Gamepad: stick, A to jump, X for steam, Start for a break."),
      row(button("Back", () => from(), "play")),
    );
  };
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el(
      "label",
      { cls: "slider" },
      text,
      el("input", {
        type: "range",
        min: "0",
        max: "1",
        step: "0.05",
        value: String(kept[name]),
        oninput(e) {
          kept[name] = Number((e.target as HTMLInputElement).value);
          acts.changed();
        },
      }),
    );
  const settings = (): void => {
    show(
      el("h2", {}, "Settings"),
      slider("sound", "Sound"),
      slider("music", "Music"),
      row(button("Back", () => from(), "play")),
    );
  };
  const more = (): HTMLElement[] => [
    button("How to play", how, "quiet"),
    button("Settings", settings, "quiet"),
  ];

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      show(
        el("h1", {}, "Kettle Run"),
        el(
          "p",
          { cls: "lead" },
          LEVELS.indexOf(level) < 3
            ? "Tilly went back for the kettle that was left at the picnic. Now bring it home by tea time."
            : "The water is hot, but there is no tea in the house. Tilly packs the kettle and goes to get some.",
        ),
        levels(),
        row(button(`Play ${level.name}`, acts.play, "play"), ...more()),
      );
    },
    pause() {
      from = menu.pause;
      show(
        el("h2", {}, "A short break"),
        row(button("Go on", acts.play, "play"), button("Start again", acts.again)),
        row(
          button("Levels", () => acts.go(level.id, false), "quiet"),
          ...more(),
        ),
      );
    },
    results({ sugar: bits, time, drops, falls, all: most, record }) {
      from = () => menu.results({ sugar: bits, time, drops, falls, all: most, record });
      const next = LEVELS[LEVELS.indexOf(level) + 1];
      show(
        el("h2", {}, ENDS[level.id] ?? `${level.name}: done`),
        el(
          "dl",
          {},
          el("dt", {}, "Sugar"),
          el("dd", {}, sugar(bits)),
          el("dt", {}, "Time"),
          el("dd", {}, clock(time), record && el("em", {}, " fastest yet")),
          el("dt", {}, "Drops"),
          el("dd", {}, `${drops} of ${most}`),
          el("dt", {}, "Falls"),
          el("dd", {}, String(falls)),
        ),
        row(
          next
            ? button(`On to ${next.name}`, () => acts.go(next.id, true), "play")
            : button("Levels", () => acts.go(level.id, false), "play"),
          button("Once more", acts.again),
        ),
      );
    },
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
