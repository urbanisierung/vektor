/**
 * Coming back after the GPU was lost, or the page with it: phones take both from pages in the background or too large.
 * The game saves and one tap loads it again, with less.
 */
import type { Tier } from "@vektor/engine";
import { isPhone } from "./phone";
import { addressWith, endStart } from "./start";

const KEY = "vektor.lost";
const ALIVE = "vektor.alive";
/** The page notes that it lives this often; it was ended when the note is this fresh and nothing said goodbye. */
const BEAT = 5000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Private windows may refuse to store: then every loss is the first. */
const keep = (store: Store, key: string, value: string): void => {
  try {
    store.setItem(key, value);
  } catch {}
};

export const noteLoss = (store: Store): void => keep(store, KEY, "1");

/**
 * At the start of a page: whether to load less, because the graphics were lost before. It holds until the tab is
 * closed: with everything it would only happen again. A page that ended without a goodbye counts as a loss.
 */
export function startsLean(store: Store, now: number): boolean {
  const alive = Number(store.getItem(ALIVE));
  if (alive > 0 && now - alive < 2 * BEAT) noteLoss(store);
  store.removeItem(ALIVE);
  return store.getItem(KEY) !== null;
}

const stores = (): Store | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/** On a computer: how often a game was too much for it. One tier less each time, and it is kept for the next visit. */
const HEAVY = "vektor.heavy:";
const STARTING = "vektor.starting:";
const MOST = 3;

/** Per game: one that is heavy says nothing about the others. */
export const heavyKey = (path: string): string => HEAVY + path;

/** `param`: what the address says of `less`; "0" forgets it all. */
export function heaviness(store: Store, path: string, param: string | null): number {
  // It was still loading when it ended, and nothing said goodbye: the browser crashed, or someone pulled the plug.
  if (store.getItem(STARTING + path) !== null) {
    store.removeItem(STARTING + path);
    noteHeavy(store, path);
  }
  if (param === "0") store.removeItem(HEAVY + path);
  const kept = Number(store.getItem(HEAVY + path)) || 0;
  return Math.min(MOST, Math.max(kept, param === null || param === "0" ? 0 : Number(param) || 1));
}

export function noteHeavy(store: Store, path: string): void {
  const kept = Number(store.getItem(HEAVY + path)) || 0;
  keep(store, HEAVY + path, String(Math.min(MOST, kept + 1)));
}

const lasting = (): Store | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

/** The game took more than this computer has: its next start gets simpler graphics. */
export function noteTooHeavy(): void {
  const store = isPhone() ? stores() : lasting();
  if (!store) return;
  if (isPhone()) noteLoss(store);
  else noteHeavy(store, location.pathname);
}

const TIERS = ["low", "medium", "high", "ultra"] as const;
/** `tier` after a game was too heavy `times`. */
export function lighter(tier: Tier, times: number): Tier {
  const at = TIERS.indexOf(tier as (typeof TIERS)[number]);
  return at < 0 ? tier : TIERS[Math.max(0, at - times)]!;
}

let heavy: number | undefined;
/** How often this game was too much for this computer; 0 on phones, which have ways of their own. */
export function timesTooHeavy(): number {
  if (heavy !== undefined) return heavy;
  const store = isPhone() ? undefined : lasting();
  if (!store) return (heavy = 0);
  heavy = heaviness(store, location.pathname, new URLSearchParams(location.search).get("less"));
  const note = STARTING + location.pathname;
  keep(store, note, "1");
  addEventListener("pagehide", () => store.removeItem(note));
  return heavy;
}

/** The first picture is there. */
export const noteStarted = (): void => lasting()?.removeItem(STARTING + location.pathname);

let lean: boolean | undefined;
let lost = false;
let asked = false;
/** A game whose phone tier takes more than an iPhone gives starts with less; `?less=0` gives all. Before `loadsLess`. */
export const askForLess = (): void => void (asked = true);

/** `param`: what the address says of `less`. */
export const wantsLess = (param: string | null, large: boolean): boolean =>
  param === null ? large : param !== "0";

/** Whether the graphics were lost before in this tab. */
export const lostBefore = (): boolean => loadsLess() && (lost || !isPhone());

/** Whether this page loads less than its tier says: textures of half the size, small shadow maps. */
export function loadsLess(): boolean {
  if (lean !== undefined) return lean;
  if (!isPhone()) return (lean = timesTooHeavy() > 0);
  const store = stores();
  if (!store) return (lean = false);
  lost = startsLean(store, Date.now());
  lean = lost || wantsLess(new URLSearchParams(location.search).get("less"), asked);
  const beat = (): void => {
    if (document.visibilityState === "visible") keep(store, ALIVE, String(Date.now()));
  };
  setInterval(beat, BEAT);
  const goodbye = (): void => store.removeItem(ALIVE);
  addEventListener("pagehide", goodbye);
  // A hidden page may be ended at any time, which is nothing to learn from.
  document.addEventListener("visibilitychange", () => (document.hidden ? goodbye() : beat()));
  beat();
  return lean;
}

/**
 * Pixels of the picture per CSS pixel. A phone has three, but the picture and all that is as large would take a third
 * of what Safari gives a page's graphics.
 */
export const pixelRatio = (): number => {
  if (!isPhone()) return Math.min(devicePixelRatio, loadsLess() ? 1 : 2);
  if (!loadsLess()) return Math.min(devicePixelRatio, 1.5);
  // What started with less and was lost still needs something left to give.
  return lost && asked ? 0.75 : 1;
};

const PANEL =
  "position:fixed;inset:0;z-index:40;display:grid;place-content:center;gap:0.75rem;padding:1.5rem;border:0;" +
  "background:rgb(5 8 12 / 88%);color:#eef3f8;font:1.1rem/1.5 system-ui,sans-serif;text-align:center";

/** Says that the graphics are gone; one tap anywhere, or a key, loads the page again. `why` is for us, on a screenshot. */
export function offerReload(why: string, again: () => void = () => location.reload()): void {
  const panel = document.createElement("button");
  panel.type = "button";
  panel.style.cssText = PANEL;
  const what = document.createElement("span");
  what.textContent = `Your ${isPhone() ? "phone" : "browser"} took the graphics away from the game.`;
  const go = document.createElement("strong");
  go.textContent = "Tap to go on with simpler graphics";
  const detail = document.createElement("small");
  detail.textContent = why;
  detail.style.opacity = "0.6";
  // Errors that follow from the loss would stand behind it.
  const fatal = document.getElementById("fatal");
  if (fatal) fatal.hidden = true;
  const stop = document.createElement("span");
  stop.textContent = "Stop the game";
  stop.style.cssText =
    "justify-self:center;padding:0.7rem 1.4rem;border-radius:8px;background:#33415a";
  stop.addEventListener("click", (e) => {
    e.stopPropagation();
    location.replace(addressWith(location.search, "stopped"));
  });
  panel.id = "lost";
  panel.append(what, go, detail, stop);
  panel.addEventListener("click", again, { once: true });
  document.body.append(panel);
  panel.focus();
}

/** A line at the top that goes by itself. */
export function sayLess(): void {
  const line = document.createElement("div");
  line.setAttribute("role", "status");
  if (isPhone())
    line.textContent = "Running with simpler graphics, because the phone ran out of memory.";
  else {
    line.textContent = "Running with simpler graphics. ";
    const back = document.createElement("a");
    back.href = addressWith(location.search, "less=0");
    back.textContent = "Use the full ones";
    back.style.cssText = "color:#8fd0ff;pointer-events:auto";
    line.append(back);
  }
  line.style.cssText =
    "position:fixed;z-index:30;left:50%;top:calc(0.75rem + env(safe-area-inset-top));translate:-50% 0;" +
    "padding:0.4rem 0.9rem;border-radius:6px;background:rgb(5 8 12 / 82%);color:#eef3f8;" +
    "font:0.9rem/1.4 system-ui,sans-serif;pointer-events:none";
  document.body.append(line);
  setTimeout(() => line.remove(), isPhone() ? 8000 : 15_000);
}

/** For `createEngine`: saves, then offers to load again, at once if the player looks, else when they come back. */
export function onGpuLost(save?: () => void): (message: string, why: string) => void {
  return (_, why) => {
    save?.();
    // Taken while hidden is normal and says nothing about the memory.
    if (!document.hidden) noteTooHeavy();
    endStart();
    const after = Math.round(performance.now() / 1000);
    offerReload(`${why}, after ${after} s${loadsLess() ? ", with less" : ""}`);
  };
}
