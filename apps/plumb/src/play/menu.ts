/** A paper tag on two threads: the beginning, settings, a break and the results. */
import { isPhone, learned } from "@vektor/shell";
import { el } from "./dom";
import { clock, type Kept } from "./keep";
import { GAME } from "./learn";

export interface Menu {
  readonly open: boolean;
  home(): void;
  pause(): void;
  results(run: { time: number; backs: number; record: boolean }): void;
  close(): void;
}
interface Acts {
  /** Begins or goes on. */
  play(): void;
  again(): void;
  learn(): void;
  /** The page with all keys. */
  keys(): void;
  changed(): void;
  pressed(): void;
}
const row = (...nodes: Node[]): HTMLElement => el("div", { cls: "row" }, ...nodes);

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const tag = el("div", { cls: "tag" });
  const all = el("div", { cls: "menu", hidden: true }, tag);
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
  const show = (kind: string, ...nodes: (Node | false)[]): void => {
    tag.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    tag.scrollTop = 0;
    if (!isPhone()) tag.querySelector<HTMLElement>(".play")?.focus();
  };
  let from = (): void => menu.home();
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
  const settings = (): void =>
    show(
      "",
      el("h2", {}, "Settings"),
      slider("sound", "Sound"),
      slider("music", "Music"),
      row(button("Back", () => from(), "play")),
    );
  const more = (): HTMLElement[] => [
    button("Keys", acts.keys, "quiet"),
    button("Settings", settings, "quiet"),
  ];
  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      show(
        "home",
        el("h1", {}, "Plumb"),
        el(
          "p",
          {},
          "The whole world hangs on threads, and tonight the lamp at its end is dark. Pim the dormouse goes to light it. Every step tips the balance.",
        ),
        row(
          button("Play", acts.play, "play"),
          button("Learn to play", acts.learn, learned(GAME) ? "quiet" : ""),
          ...more(),
        ),
        kept.best > 0 && el("p", { cls: "best" }, `Your best: ${clock(kept.best)}`),
      );
    },
    pause() {
      from = menu.pause;
      show(
        "",
        el("h2", {}, "A short break"),
        row(button("Go on", acts.play, "play"), button("Start again", acts.again)),
        row(button("Learn to play", acts.learn, "quiet"), ...more()),
      );
    },
    results(run) {
      from = () => menu.results(run);
      show(
        "low",
        el("h2", {}, "The lamp is lit"),
        el(
          "dl",
          {},
          el("dt", {}, "Time"),
          el("dd", {}, clock(run.time), run.record && el("em", {}, " fastest yet")),
          el("dt", {}, "Steps back"),
          el("dd", {}, String(run.backs)),
        ),
        row(button("Once more", acts.again, "play"), ...more()),
      );
    },
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
