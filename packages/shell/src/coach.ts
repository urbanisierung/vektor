/** Learning a game by doing: a card that says one thing at a time and waits until the player has done it, and a page with all keys. docs/plan/learn.md */
import "./coach.css";

export type Device = "keys" | "pad" | "touch";

/** One thing the player can press, as each device calls it. A device that lacks it leaves it out. */
export interface Cap {
  keys?: string | readonly string[];
  pad?: string | readonly string[];
  touch?: string | readonly string[];
  /** Is it held right now? The cap lights up. */
  down?(): boolean;
}

export interface CoachStep {
  title: string;
  /** `{name}` becomes that cap. Per device only where the words differ. */
  say: string | Readonly<Partial<Record<Device, string>>>;
  /** Shown when nothing has worked for a while. */
  hint?: string;
  /** Called when the step begins, also when it is taken again. */
  begin?(): void;
  /** How much is done, 0 to 1; `true` is all of it. Called once a frame, must not allocate. */
  done(dt: number): number | boolean;
  /** Devices that cannot do this: they skip it. */
  not?: readonly Device[];
}

export interface CoachOptions {
  /** Name under which it is remembered that the lesson was finished. */
  game: string;
  steps: readonly CoachStep[];
  caps: Readonly<Record<string, Cap>>;
  /** The last words, after the last step. */
  end?: CoachStep["say"];
  /** What the button after the last step does. */
  play: { text: string; run(): void };
  /** The player leaves the lesson before its end. */
  leave(): void;
}

export interface Coach {
  readonly element: HTMLElement;
  /** Index of the step; `steps.length` once all are done. */
  readonly at: number;
  /** Once a frame while the game runs, not while it is paused. */
  update(dt: number): void;
  /** On to the next step, or `-1` back. */
  go(by: 1 | -1): void;
  destroy(): void;
}

/** Seconds that a finished step stays, and until its hint shows. */
export const PRAISE = 1;
export const PATIENCE = 12;

const STORE = "vektor.learned";

function stored(): Record<string, unknown> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(STORE) ?? "null");
    return typeof all === "object" && all !== null ? (all as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Has the player finished this game's lesson, or said no to it? Menus offer it first until then. */
export const learned = (game: string): boolean => stored()[game] === true;

export function setLearned(game: string): void {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...stored(), [game]: true }));
  } catch {
    // Private mode: it is offered again next time.
  }
}

/** The link `?learn` opens a game in its lesson. */
export const wantsLesson = (search = location.search): boolean =>
  new URLSearchParams(search).has("learn");

let using: Device | null = null;
let listening = false;

/** What the player used last. Pads tell nobody, so they are asked. */
export function deviceNow(): Device {
  if (!listening) {
    listening = true;
    addEventListener("keydown", (e) => e.isTrusted && (using = "keys"), { capture: true });
    addEventListener("pointerdown", (e) => (using = e.pointerType === "touch" ? "touch" : "keys"), {
      capture: true,
    });
    using ??= matchMedia("(pointer: coarse)").matches ? "touch" : "keys";
  }
  const pads = navigator.getGamepads?.() ?? [];
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad) continue;
    for (let b = 0; b < pad.buttons.length; b++) if (pad.buttons[b]!.pressed) using = "pad";
    for (let a = 0; a < pad.axes.length && a < 4; a++)
      if (Math.abs(pad.axes[a]!) > 0.5) using = "pad";
  }
  return using!;
}

/** `KeyboardEvent.code` as it is printed on the key. */
export function keyLabel(code: string): string {
  const arrow = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" }[code];
  return (
    arrow ??
    code
      .replace(/^Key|^Digit/, "")
      .replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, "$1")
      .replace("Control", "Ctrl")
      .replace("Escape", "Esc")
      .replace(/^Mouse0$/, "Left click")
      .replace(/^Mouse1$/, "Middle click")
      .replace(/^Mouse2$/, "Right click")
  );
}

/** All keys of an action, left and right Shift once. */
export const keyLabels = (codes: readonly string[]): string[] => [...new Set(codes.map(keyLabel))];

const list = (v: string | readonly string[] | undefined): readonly string[] =>
  v === undefined ? [] : typeof v === "string" ? [v] : v;

/** Fills `into` with the words; every `{name}` becomes keycaps. Returns the caps that can light up. */
function write(
  into: HTMLElement,
  text: string,
  caps: CoachOptions["caps"],
  device: Device,
): [HTMLElement, () => boolean][] {
  const lit: [HTMLElement, () => boolean][] = [];
  into.replaceChildren();
  for (const [i, part] of text.split(/\{(\w+)\}/).entries()) {
    if (i % 2 === 0) {
      into.append(part);
      continue;
    }
    const cap = caps[part];
    if (!cap) throw new Error(`No cap {${part}}`);
    const box = document.createElement("span");
    box.className = "coach-caps";
    for (const name of list(cap[device] ?? cap.keys)) {
      const key = document.createElement("kbd");
      key.textContent = name;
      box.append(key);
    }
    into.append(box);
    if (cap.down) lit.push([box, () => cap.down!()]);
  }
  return lit;
}

const words = (say: CoachStep["say"], device: Device): string =>
  typeof say === "string" ? say : (say[device] ?? say.keys ?? "");

/** Clicked, a button gives the focus back: the keys belong to the game. */
const press = (button: HTMLButtonElement, run: () => void): void =>
  button.addEventListener("click", () => {
    button.blur();
    run();
  });

export function createCoach(root: HTMLElement, options: CoachOptions): Coach {
  const { steps, caps, game } = options;
  const doc = root.ownerDocument;
  const element = doc.createElement("section");
  element.className = "coach";
  element.setAttribute("aria-label", "Lesson");
  element.innerHTML = `
<header><b></b><small></small></header>
<p class="coach-say" role="status"></p>
<p class="coach-hint" hidden></p>
<div class="coach-bar"><i></i></div>
<footer>
  <button type="button" class="coach-back">Back <kbd>⌫</kbd></button>
  <button type="button" class="coach-skip">Skip <kbd></kbd></button>
  <button type="button" class="coach-leave">End lesson</button>
</footer>`;
  root.append(element);
  const q = (s: string): HTMLElement => element.querySelector<HTMLElement>(s)!;
  const title = q("header b");
  const count = q("header small");
  const say = q(".coach-say");
  const hint = q(".coach-hint");
  const bar = q(".coach-bar");
  const back = q(".coach-back") as HTMLButtonElement;
  const skip = q(".coach-skip") as HTMLButtonElement;
  const leave = q(".coach-leave") as HTMLButtonElement;

  let at = -1;
  let device = deviceNow();
  let lit: [HTMLElement, () => boolean][] = [];
  let share = 0;
  let praise = 0;
  let idle = 0;
  /** The pad's Back button was down in the last frame. */
  let held = false;

  const can = (i: number): boolean => !steps[i]!.not?.includes(device);

  const draw = (): void => {
    element.dataset["device"] = device;
    const step = steps[at];
    const over = !step;
    element.classList.toggle("over", over);
    title.textContent = step ? step.title : "That is all you need";
    let place = 0;
    let of = 0;
    for (let i = 0; i < steps.length; i++) {
      if (!can(i)) continue;
      of++;
      if (i <= at) place++;
    }
    count.textContent = over ? "" : `${place} of ${of}`;
    lit = write(say, words(step ? step.say : (options.end ?? "Have fun."), device), caps, device);
    const help = step?.hint ?? "";
    lit.push(...write(hint, help, caps, device));
    hint.hidden = !help || idle < PATIENCE;
    back.hidden = over || place <= 1;
    back.querySelector("kbd")!.hidden = device !== "keys";
    leave.hidden = over;
    bar.hidden = over;
    skip.firstChild!.textContent = over ? `${options.play.text} ` : "Skip ";
    const key = skip.querySelector("kbd")!;
    key.hidden = device === "touch";
    key.textContent = device === "pad" ? "View" : "Enter";
  };

  const show = (part: number): void => {
    share = part;
    bar.style.setProperty("--share", part.toFixed(2));
  };

  const go = (by: 1 | -1): void => {
    if (at >= steps.length && by === 1) return options.play.run();
    let next = at + by;
    while (next >= 0 && next < steps.length && !can(next)) next += by;
    if (next < 0) return;
    at = next;
    praise = idle = 0;
    delete element.dataset["good"];
    show(0);
    if (at === steps.length) setLearned(game);
    else steps[at]!.begin?.();
    draw();
  };

  const key = (e: KeyboardEvent): void => {
    const by = e.code === "Enter" ? 1 : e.code === "Backspace" ? -1 : 0;
    if (!by || e.repeat || !element.isConnected || element.closest("[hidden]")) return;
    // On a focused button, Enter already means that button.
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    e.preventDefault();
    go(by);
  };
  addEventListener("keydown", key);
  press(back, () => go(-1));
  press(skip, () => go(1));
  press(leave, () => {
    setLearned(game);
    options.leave();
  });
  go(1);

  return {
    element,
    get at() {
      return at;
    },
    go,
    update(dt) {
      const now = deviceNow();
      if (now !== device) {
        device = now;
        if (at < steps.length && !can(at)) return go(1);
        draw();
      }
      let view = false;
      if (device === "pad") {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) view ||= pads[i]?.buttons[8]?.pressed === true;
      }
      const pressed = view && !held;
      held = view;
      if (pressed) return go(1);
      for (let i = 0; i < lit.length; i++) lit[i]![0].classList.toggle("down", lit[i]![1]());
      const step = steps[at];
      if (!step) return;
      if (praise > 0) {
        if ((praise -= dt) <= 0) go(1);
        return;
      }
      const part = Math.min(1, Number(step.done(dt)));
      if (part >= 1) {
        show(1);
        praise = PRAISE;
        element.dataset["good"] = "";
        hint.hidden = true;
        return;
      }
      if (Math.abs(part - share) > 0.01) {
        // Getting on is no reason for a hint.
        if (part > share) idle = 0;
        show(part);
      }
      const before = idle;
      idle += dt;
      if (before < PATIENCE && idle >= PATIENCE) hint.hidden = !step.hint;
    },
    destroy() {
      removeEventListener("keydown", key);
      element.remove();
    },
  };
}

/** Counts up while `now` holds: `const held = during(1.5)`, then `held(dt, pressed)` from 0 to 1. */
export function during(seconds: number): (dt: number, now: boolean) => number {
  let sum = 0;
  return (dt, now) => {
    if (sum >= 1) sum = 0;
    if (now) sum += dt / seconds;
    return Math.min(1, sum);
  };
}

export interface KeyRow extends Cap {
  what: string;
}
export interface KeyGroup {
  title: string;
  rows: readonly KeyRow[];
}

export interface KeysCard {
  readonly open: boolean;
  show(on: boolean): void;
  destroy(): void;
}

/**
 * All keys on one page, over the running game: `?` or F1 opens it in every game, the same or Esc closes it.
 * Make it before the game listens for keys, so that an Esc for the card does not reach the game, too.
 */
export function createKeysCard(
  root: HTMLElement,
  options: {
    /** Asked anew each time, because keys can be set. */
    groups(): readonly KeyGroup[];
    /** Pause, let go of the mouse, go on. */
    changed(open: boolean): void;
    /** Starts the lesson from here. */
    learn?(): void;
  },
): KeysCard {
  const doc = root.ownerDocument;
  const element = doc.createElement("div");
  element.className = "coach-keys";
  element.hidden = true;
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Keys");
  root.append(element);

  const button = (text: string, run: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", run);
    return b;
  };
  const draw = (): void => {
    const device = deviceNow();
    const sheet = doc.createElement("div");
    const head = doc.createElement("h2");
    head.textContent = device === "touch" ? "What your fingers do" : "Keys";
    const groups = doc.createElement("div");
    groups.className = "coach-groups";
    for (const group of options.groups()) {
      const rows = group.rows.filter((r) => list(r[device]).length > 0);
      if (!rows.length) continue;
      const box = doc.createElement("section");
      const h = doc.createElement("h3");
      h.textContent = group.title;
      const dl = doc.createElement("dl");
      for (const row of rows) {
        const dt = doc.createElement("dt");
        write(dt, "{row}", { row }, device);
        const dd = doc.createElement("dd");
        dd.textContent = row.what;
        dl.append(dt, dd);
      }
      box.append(h, dl);
      groups.append(box);
    }
    const foot = doc.createElement("footer");
    const { learn } = options;
    if (learn) {
      foot.append(
        button("Learn to play", () => {
          show(false);
          learn();
        }),
      );
    }
    foot.append(button("Close", () => show(false)));
    sheet.append(head, groups, foot);
    element.replaceChildren(sheet);
  };
  const show = (on: boolean): void => {
    if (on === !element.hidden) return;
    if (on) draw();
    element.hidden = !on;
    // The game may give the focus to something of its own.
    if (!on) (doc.activeElement as HTMLElement | null)?.blur();
    options.changed(on);
    if (on)
      element
        .querySelector<HTMLElement>("footer button:last-child")!
        .focus({ preventScroll: true });
  };
  const key = (e: KeyboardEvent): void => {
    const hidden = element.hidden === true;
    const typing: boolean =
      e.target instanceof Element &&
      e.target.matches("input:not([type=range]):not([type=checkbox]), textarea, [contenteditable]");
    // `key`, not `code`: the question mark is elsewhere on a German keyboard.
    const wanted = e.code === "F1" || (e.key === "?" && !typing);
    if (wanted || (!hidden && e.code === "Escape")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) show(wanted ? hidden : false);
    } else if (!hidden && !["Tab", "Enter", "Space"].includes(e.code)) e.stopImmediatePropagation();
  };
  addEventListener("keydown", key, { capture: true });
  return {
    get open() {
      return !element.hidden;
    },
    show,
    destroy() {
      removeEventListener("keydown", key, { capture: true });
      element.remove();
    },
  };
}
