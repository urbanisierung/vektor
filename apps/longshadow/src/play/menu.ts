/** Title, saves, pause, settings and journal: plain DOM, driven by mouse, touch, keys or a gamepad. */
import type { Tier } from "@vektor/engine";
import { isPhone, learned } from "@vektor/shell";
import type { Page } from "../story/types";
import { ACTIONS, type Action, type SaveMeta, type Settings, type Volumes } from "./api";
import { HOUR_NAMES } from "./hud-state";
import { holds, keyLabel, padLabel, playedLabel, step } from "./loop";
import { PLACES } from "./map-data";
import "./menu.css";
import { type Section, settingsSections, tierChoices } from "./menu-layout";
import { defaultSettings, rebind } from "./settings";

export interface MenuHost {
  /** Changed in place, then `changed` is called. */
  settings: Settings;
  changed(): void;
  /** Saves the settings and starts the page again. */
  reload(): void;
  list(): (SaveMeta | null)[];
  latest(): number;
  newGame(slot: number): void;
  /** False: the save could not be read, and was left alone. */
  load(slot: number): boolean;
  resume(): void;
  openMap(): void;
  quit(): void;
  /** Starts the lesson. */
  learn(): void;
  /** Shows the page of keys. */
  keys(): void;
  pages: readonly Page[];
  flags(i: number): boolean;
  hour(): number;
  lamp(): boolean;
}

export type Screen = "title" | "new" | "load" | "confirm" | "pause" | "settings" | "journal";

const ACTION_NAMES: Readonly<Record<Action, string>> = {
  forward: "Forward",
  back: "Back",
  left: "Left",
  right: "Right",
  jump: "Jump",
  sprint: "Sprint",
  strike: "Strike",
  guard: "Guard",
  dodge: "Dodge / dive",
  use: "Use",
  lock: "Lock on",
  lamp: "Lamp",
  parasol: "Parasol",
  hour: "Hour ring",
  map: "Map",
  journal: "Journal",
  pause: "Pause",
};

const FOCUSABLE = "button:not(:disabled), input, select, a[href], summary";

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (label: string, press: () => void, disabled = false): HTMLButtonElement => {
  const b = el("button", { type: "button", textContent: label, disabled });
  b.addEventListener("click", press);
  return b;
};

function benchReport(): string | null {
  try {
    return localStorage.getItem("longshadow.bench");
  } catch {
    return null;
  }
}

const slotText = (meta: SaveMeta | null, i: number): string => {
  if (!meta) return `${i + 1}. Empty`;
  const bells = meta.bells === 1 ? "1 bell" : `${meta.bells} bells`;
  return `${i + 1}. ${PLACES[meta.place]!.name}, ${HOUR_NAMES[meta.hour]}, ${bells}, ${playedLabel(meta.played)}, ${new Date(meta.at).toLocaleDateString()}`;
};

function move(within: Element, by: 1 | -1): void {
  const all = [...within.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (n) => n.offsetParent !== null,
  );
  all[step(all.indexOf(document.activeElement as HTMLElement), by, all.length)]?.focus();
}

const percent = (v: number): string => `${Math.round(v * 100)} %`;

/** Left and right of a pad: the value under the focus, or the focus itself. */
const change = (by: 1 | -1, within: Element): void => {
  const at = document.activeElement;
  if (at instanceof HTMLInputElement && at.type === "range") {
    if (by > 0) at.stepUp();
    else at.stepDown();
    at.dispatchEvent(new Event("input"));
  } else if (at instanceof HTMLSelectElement) {
    // Applied with A: each change reloads.
    at.selectedIndex = step(at.selectedIndex, by, at.length);
  } else move(within, by);
};

export function createMenu(root: HTMLElement, host: MenuHost) {
  const box = el("div", { className: "ls-menu", hidden: true });
  box.setAttribute("role", "dialog");
  const panel = el("div", { className: "ls-panel" });
  const status = el("p", { className: "ls-status" });
  status.setAttribute("role", "status");
  box.append(panel);
  root.append(box);

  let screen: Screen = "title";
  /** Where settings and journal lead back to. */
  let from: "title" | "pause" = "title";
  /** Waiting for the new key or pad button of an action. */
  let capture: { action: Action; pad: boolean } | undefined;
  let chosen = 0;

  const show = (next: Screen, title: string, ...children: Child[]): void => {
    screen = next;
    capture = undefined;
    box.hidden = false;
    box.dataset["screen"] = next;
    box.setAttribute("aria-label", title);
    status.textContent = "";
    panel.replaceChildren(el(next === "title" ? "h1" : "h2", {}, title), ...children, status);
    panel.scrollTop = 0;
    panel.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
  };

  const load = (slot: number): void => {
    if (!host.load(slot)) status.textContent = "This save could not be read. It is left as it was.";
  };

  const title = (): void => {
    from = "title";
    const latest = host.latest();
    const learn = button("Learn to play", host.learn);
    learn.classList.toggle("first", !learned("longshadow"));
    show(
      "title",
      "Longshadow",
      ...(latest < 0 ? [] : [button("Continue", () => load(latest))]),
      button("New game", newGame),
      learn,
      button("Load", loadScreen, latest < 0),
      button("Settings", settings),
    );
  };

  const newGame = (): void => {
    const slots = host.list();
    show(
      "new",
      "New game",
      ...slots.map((meta, i) =>
        button(slotText(meta, i), () => (meta ? confirm(i, meta) : host.newGame(i))),
      ),
      button("Back", title),
    );
  };

  const confirm = (slot: number, meta: SaveMeta): void => {
    chosen = slot;
    show(
      "confirm",
      "Overwrite this save?",
      el("p", {}, slotText(meta, slot)),
      button("Keep it", newGame),
      button("Overwrite", () => host.newGame(chosen)),
    );
  };

  const loadScreen = (): void =>
    show(
      "load",
      "Load",
      ...host.list().map((meta, i) => button(slotText(meta, i), () => load(i), !meta)),
      button("Back", title),
    );

  const pause = (): void => {
    from = "pause";
    show(
      "pause",
      "Paused",
      button("Resume", host.resume),
      button("Map", host.openMap),
      button("Journal", () => journal()),
      button("Settings", settings),
      button(isPhone() ? "Controls" : "Keys", host.keys),
      button("Quit to title", host.quit),
    );
  };

  const journal = (): void => {
    from = "pause";
    const flags = host.flags;
    const hour = host.hour();
    const lamp = host.lamp();
    const pages: HTMLElement[] = [];
    for (const page of host.pages) {
      const lines = page.lines.filter((l) => holds(l.when, flags, hour, lamp));
      if (lines.length === 0) continue;
      const done = page.done !== undefined && holds(page.done, flags, hour, lamp);
      pages.push(
        el(
          "section",
          { className: done ? "done" : "" },
          el("h3", {}, page.title),
          ...lines.map((l) => el("p", {}, l.text)),
        ),
      );
    }
    if (pages.length === 0) pages.push(el("p", { className: "quiet" }, "Nothing written yet."));
    show("journal", "Journal", ...pages, button("Back", back));
  };

  const slider = (
    label: string,
    min: number,
    max: number,
    by: number,
    value: number,
    text: (v: number) => string,
    set: (v: number) => void,
  ): HTMLElement => {
    const out = el("output", {}, text(value));
    const input = el("input", {
      type: "range",
      min: String(min),
      max: String(max),
      step: String(by),
    });
    input.value = String(value);
    input.addEventListener("input", () => {
      set(Number(input.value));
      out.textContent = text(Number(input.value));
      host.changed();
    });
    return el("label", {}, el("span", {}, label), input, out);
  };

  const check = (label: string, value: boolean, set: (v: boolean) => void): HTMLElement => {
    const input = el("input", { type: "checkbox", checked: value });
    input.addEventListener("change", () => {
      set(input.checked);
      host.changed();
    });
    return el("label", {}, el("span", {}, label), input);
  };

  const bindingButtons = new Map<string, HTMLButtonElement>();
  const bindingText = (action: Action, pad: boolean): string => {
    const s = host.settings;
    return pad
      ? s.pad[action].map(padLabel).join(", ") || "-"
      : s.bindings[action].map(keyLabel).join(", ") || "-";
  };
  const relabel = (): void => {
    for (const a of ACTIONS) {
      for (const pad of [false, true]) {
        const b = bindingButtons.get(`${a}${pad}`);
        if (!b) continue;
        b.textContent = bindingText(a, pad);
        b.setAttribute(
          "aria-label",
          `${ACTION_NAMES[a]}, ${pad ? "gamepad" : "key"}: ${b.textContent}`,
        );
      }
    }
  };

  const bindingRow = (action: Action): HTMLElement => {
    const cell = (pad: boolean): HTMLButtonElement => {
      const b = button("", () => {
        capture = { action, pad };
        b.textContent = pad ? "Press a button" : "Press a key";
        status.textContent = `${b.textContent} for ${ACTION_NAMES[action]}. Esc cancels.`;
      });
      bindingButtons.set(`${action}${pad}`, b);
      return b;
    };
    return el(
      "div",
      { className: "ls-bind" },
      el("span", {}, ACTION_NAMES[action]),
      cell(false),
      cell(true),
    );
  };

  const settings = (): void => {
    const s = host.settings;
    const volume = (label: string, key: keyof Volumes): HTMLElement =>
      slider(label, 0, 1, 0.05, s.volume[key], percent, (v) => (s.volume[key] = v));
    const phone = isPhone();
    const tiers = tierChoices(phone);
    const tier = el(
      "select",
      {},
      ...tiers.map((t) => el("option", { value: t }, t[0]!.toUpperCase() + t.slice(1))),
    );
    tier.value = s.tier && tiers.includes(s.tier) ? s.tier : "auto";
    tier.addEventListener("change", () => {
      s.tier = tier.value === "auto" ? null : (tier.value as Tier);
      host.reload();
    });
    const report = benchReport();
    bindingButtons.clear();
    const sections: Record<Section, () => Child[]> = {
      sound: () => [
        el("h3", {}, "Sound"),
        volume("Overall", "master"),
        volume("Effects", "effects"),
        volume("Wind and water", "ambience"),
        volume("Music", "music"),
      ],
      view: () => [
        el("h3", {}, "View"),
        slider("Field of view", 45, 80, 1, s.fov, String, (v) => (s.fov = v)),
        slider("Text size", 0.85, 1.6, 0.05, s.textScale, percent, (v) => (s.textScale = v)),
        check("Reduced motion", s.reducedMotion, (v) => (s.reducedMotion = v)),
      ],
      controls: () => [
        el("h3", {}, "Controls"),
        slider("Look speed", 0.2, 3, 0.1, s.sensitivity, percent, (v) => (s.sensitivity = v)),
        check("Invert up and down", s.invertY, (v) => (s.invertY = v)),
        // The touch buttons have their own ways.
        ...(phone
          ? []
          : [
              check("Sprint: press once", s.toggle.sprint, (v) => (s.toggle.sprint = v)),
              check("Guard: press once", s.toggle.guard, (v) => (s.toggle.guard = v)),
              check("Hour ring: press once", s.toggle.hour, (v) => (s.toggle.hour = v)),
            ]),
      ],
      picture: () => [
        el("h3", {}, phone ? "Graphics" : "Picture"),
        el("label", {}, el("span", {}, "Quality (reloads the page)"), tier),
        report
          ? el("details", {}, el("summary", {}, "Last speed test"), el("pre", {}, report))
          : el("p", { className: "quiet" }, "No speed test yet."),
        el("a", { href: "?bench" }, "Run the speed test (40 s)"),
      ],
      keys: () => [
        el("h3", {}, "Keys and gamepad"),
        ...ACTIONS.map(bindingRow),
        button("Reset keys and buttons", () => {
          const fresh = defaultSettings();
          Object.assign(s.bindings, fresh.bindings);
          Object.assign(s.pad, fresh.pad);
          host.changed();
          relabel();
        }),
      ],
    };
    show(
      "settings",
      "Settings",
      ...settingsSections(phone).flatMap((name) => sections[name]()),
      button("Back", back),
    );
    relabel();
  };

  function back(): void {
    if (capture) {
      capture = undefined;
      status.textContent = "";
      relabel();
    } else if (screen === "settings" || screen === "journal") {
      if (from === "title") title();
      else pause();
    } else if (screen === "confirm") newGame();
    else if (screen === "new" || screen === "load") title();
    else if (screen === "pause") host.resume();
  }

  const bind = (code: string | number): void => {
    const { action, pad } = capture!;
    if (pad) rebind(host.settings.pad, action, code as number);
    else rebind(host.settings.bindings, action, code as string);
    capture = undefined;
    status.textContent = "";
    host.changed();
    relabel();
  };

  addEventListener(
    "keydown",
    (e) => {
      if (box.hidden) return;
      if (capture) {
        e.preventDefault();
        if (e.code === "Escape") back();
        else if (!capture.pad) bind(e.code);
        return;
      }
      if (e.code !== "ArrowUp" && e.code !== "ArrowDown") return;
      if (e.target instanceof HTMLSelectElement) return;
      e.preventDefault();
      move(box, e.code === "ArrowUp" ? -1 : 1);
    },
    { capture: true },
  );
  box.addEventListener("mousedown", (e) => {
    if (!capture || capture.pad) return;
    e.preventDefault();
    bind(`Mouse${e.button}`);
    // The click that follows must not start another capture.
    addEventListener("click", (c) => c.stopPropagation(), { capture: true, once: true });
  });
  box.addEventListener("contextmenu", (e) => e.preventDefault());

  /** Buttons of the pad that were down in the last frame. */
  let was = 0;

  return {
    title,
    newGame,
    /** The journal is what it shows. */
    get reads(): boolean {
      return !box.hidden && screen === "journal";
    },
    pause,
    journal,
    back,
    close(): void {
      box.hidden = true;
      capture = undefined;
    },
    get isOpen(): boolean {
      return !box.hidden;
    },
    get capturing(): boolean {
      return capture !== undefined;
    },
    /** The gamepad in a menu, once per frame. `within` is what it walks: this menu, or the map. */
    tick(pad: Gamepad | null, within: Element | null, cancel: () => void): void {
      let now = 0;
      if (pad) {
        for (let i = 0; i < pad.buttons.length && i < 20; i++)
          if (pad.buttons[i]!.pressed) now |= 1 << i;
        const y = pad.axes[1] ?? 0;
        if (y < -0.6) now |= 1 << 12;
        if (y > 0.6) now |= 1 << 13;
      }
      const hit = now & ~was;
      was = now;
      if (!hit || !within) return;
      if (capture) {
        if (capture.pad) bind(31 - Math.clz32(hit));
        return;
      }
      if (hit & (1 << 12)) move(within, -1);
      else if (hit & (1 << 13)) move(within, 1);
      else if (hit & (1 << 14)) change(-1, within);
      else if (hit & (1 << 15)) change(1, within);
      else if (hit & (1 << 0)) {
        const at = document.activeElement;
        if (at instanceof HTMLSelectElement) at.dispatchEvent(new Event("change"));
        else if (at instanceof HTMLElement) at.click();
      } else if (hit & (1 << 1)) cancel();
    },
  };
}
