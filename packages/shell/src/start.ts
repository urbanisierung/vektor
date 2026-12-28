/**
 * From the first moment of a page to the first picture, and whenever a game loads again: what goes on, how much of it
 * is done, and a stop. A stopped game is another page that loads nothing, so whatever was under way is over.
 */
import type { Engine } from "@vektor/engine";
import { MARKUP, STYLE } from "../start.mjs";
import { isPhone } from "./phone";

/** Shares of the bar: files and scene, shaders, light. */
const BUILT = 0.55;
const COMPILED = 0.9;
/** Work that is surely still to come while the first of it is counted. */
const TO_COME = 8;
/** Milliseconds that the page may keep the browser from answering a click. */
const BREATH = 30;

export interface Counted {
  asked: number;
  done: number;
}

/** 0..1 for `share` of the bar from `from` on; only `asked` of the work is known so far. */
export const along = (from: number, to: number, { asked, done }: Counted, more = 0): number =>
  from + ((to - from) * done) / Math.max(1, asked + more);

/** The page's address with `add`, and without what says how it starts. */
export function addressWith(search: string, add?: "stopped" | "less" | "less=0"): string {
  const params = new URLSearchParams(search);
  for (const key of ["stopped", "less"]) params.delete(key);
  return `?${[params.toString(), add].filter(Boolean).join("&")}`;
}

const files: Counted = { asked: 0, done: 0 };
let engine: Engine | undefined;
let base: Counted = { asked: 0, done: 0 };
let phase: "build" | "compile" | "light" | "over" = "build";
let shown = 0;
let label = "";
let part: number | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let leave: () => void = () => {};

function strip(): HTMLElement {
  let box = document.getElementById("start");
  if (!box) {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    document.body.insertAdjacentHTML("afterbegin", MARKUP);
    box = document.getElementById("start")!;
  }
  return box;
}

const since = ({ asked, done }: Counted): Counted => ({
  asked: asked - base.asked,
  done: done - base.done,
});

function write(): void {
  const work = engine?.work ?? { asked: 0, done: 0 };
  let share = along(
    0,
    BUILT,
    { asked: files.asked + work.asked, done: files.done + work.done },
    TO_COME,
  );
  let text = label || "Loading";
  if (phase === "compile") {
    const now = since(work);
    share = along(BUILT, COMPILED, now);
    text =
      now.asked > 1
        ? `Preparing the graphics, ${now.done} of ${now.asked}`
        : "Preparing the graphics";
  } else if (phase === "light") {
    share = COMPILED + 0.05;
    text = "Lighting the scene";
  } else if (part !== undefined) share = BUILT * part;
  // It never goes back, though more work turns up.
  shown = Math.min(1, Math.max(shown, share));
  const box = strip();
  box.querySelector("span")!.textContent = text;
  box.querySelector("b")!.textContent = `${Math.round(shown * 100)} %`;
  box.querySelector("u")!.style.transform = `scaleX(${shown})`;
}

/** Counts what a game fetches, as part of the bar. */
function countFiles(): void {
  const { fetch } = globalThis;
  globalThis.fetch = (...args) => {
    const answer = fetch(...args);
    if (phase === "over") return answer;
    files.asked++;
    const over = (): void => void files.done++;
    answer.then(over, over);
    return answer;
  };
}

/** Leaves the game for a page that loads nothing. All its work ends with the page: scripts, workers and graphics. */
export function stopGame(): void {
  leave();
  engine?.destroy();
  location.assign(addressWith(location.search, "stopped"));
}

const stopByLink = (e: Event): void => {
  e.preventDefault();
  stopGame();
};

/** Shows the strip. `save` keeps the player's progress when they stop. */
export function beginStart(save?: () => void): void {
  if (!timer) countFiles();
  clearInterval(timer);
  leave = save ?? leave;
  phase = "build";
  shown = 0;
  label = "";
  part = undefined;
  files.asked = files.done = 0;
  const box = strip();
  box.hidden = false;
  const stop = box.querySelector("a")!;
  stop.href = addressWith(location.search, "stopped");
  // The same function again is no second listener.
  stop.addEventListener("click", stopByLink);
  write();
  timer = setInterval(write, 200);
}

/** What goes on before the engine is there, `share` 0..1 of it. "" goes back to the usual words. */
export function sayStart(text: string, share?: number): void {
  label = text;
  part = share;
  write();
}

/** Its work counts from now on. */
export function followEngine(made: Engine): void {
  engine = made;
  label = "";
  part = undefined;
}

export function startPhase(next: "compile" | "light"): void {
  phase = next;
  // What is under way already belongs to this part of the bar.
  if (next === "compile" && engine) base = { asked: engine.work.done, done: engine.work.done };
  write();
}

export function endStart(): void {
  phase = "over";
  clearInterval(timer);
  strip().hidden = true;
}

let breathed = 0;
/**
 * Between two pieces of long work while loading: lets the browser draw and answer clicks, "Stop" above all. Costs
 * nothing when it was called a moment ago.
 */
export async function breathe(): Promise<void> {
  if (performance.now() - breathed < BREATH) return;
  await new Promise((go) => setTimeout(go));
  breathed = performance.now();
}

/** One part of a game, made after a breath: `const sky = await inTurn(() => createSky(engine))`. */
export async function inTurn<T>(make: () => T | Promise<T>): Promise<T> {
  await breathe();
  return make();
}

export interface Info {
  title: string;
  lines: readonly string[];
  choices: readonly Choice[];
}

/**
 * A stop within reach whenever a game's menu is open, and when a frame takes so long that a menu hardly opens. Beside
 * it, except on phones, what `graphics` says of the picture at that moment.
 */
export function stopButton(graphics?: () => Info): { show(open: boolean): void } {
  let tools: HTMLElement | undefined;
  let panel: HTMLElement | undefined;
  let shows = false;
  const make = (): HTMLElement => {
    const box = document.createElement("div");
    box.className = "game-tools";
    const add = (name: string, act: () => void): void => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.addEventListener("click", act);
      box.append(button);
    };
    if (graphics && !isPhone())
      add("Graphics", () => {
        const { title, lines, choices } = graphics();
        panel = askPlayer(title, lines, choices);
      });
    add("Stop the game", stopGame);
    document.body.append(box);
    return box;
  };
  return {
    show(open) {
      if (open === shows) return;
      shows = open;
      tools ??= make();
      tools.hidden = !open;
      if (!open) panel?.remove();
    },
  };
}

const PANEL =
  "position:fixed;inset:0;z-index:45;display:grid;place-content:center;justify-items:center;gap:0.75rem;padding:1.5rem;" +
  "background:rgb(5 8 12 / 94%);color:#eef3f8;font:1.05rem/1.5 system-ui,sans-serif;text-align:center";
const CHOICE =
  "min-height:44px;padding:0.5rem 1.4rem;border:0;border-radius:8px;background:#33415a;color:#fff;font:inherit;cursor:pointer";

export interface Choice {
  label: string;
  act(): void;
}

/** A question over the whole page; `act` runs after it is gone. */
export function askPlayer(
  title: string,
  lines: readonly string[],
  choices: readonly Choice[],
): HTMLElement {
  const panel = document.createElement("div");
  panel.setAttribute("role", "alertdialog");
  panel.setAttribute("aria-label", title);
  panel.className = "ask-player";
  panel.style.cssText = PANEL;
  const head = document.createElement("strong");
  head.textContent = title;
  head.style.fontSize = "1.35rem";
  panel.append(head);
  for (const line of lines) {
    const p = document.createElement("p");
    p.textContent = line;
    p.style.cssText = "margin:0;max-width:34rem;opacity:0.85";
    panel.append(p);
  }
  for (const { label: text, act } of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.style.cssText = CHOICE;
    button.addEventListener("click", () => {
      panel.remove();
      act();
    });
    panel.append(button);
  }
  document.body.append(panel);
  // Released, or one could not reach the buttons.
  if (document.pointerLockElement) document.exitPointerLock();
  panel.querySelector("button")?.focus();
  return panel;
}

/** Loads the page again, with the player's progress kept. */
export function startAgain(add?: "less" | "less=0"): void {
  leave();
  location.replace(addressWith(location.search, add));
}

const go = (add?: "less" | "less=0") => (): void =>
  location.replace(addressWith(location.search, add));

/** Whether the player stopped the game: then this is all that the page shows. */
export function isStopped(): boolean {
  if (!new URLSearchParams(location.search).has("stopped")) return false;
  strip().hidden = true;
  document.getElementById("loading")?.remove();
  askPlayer(
    `${document.title} is stopped`,
    ["Nothing is loading or running any more."],
    [
      { label: "Start again", act: go() },
      { label: "Start with simpler graphics", act: go("less") },
      // On the site a game runs in a frame.
      { label: "All games", act: () => (window.top ?? window).location.assign("/") },
    ],
  );
  return true;
}
