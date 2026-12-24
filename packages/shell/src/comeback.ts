/**
 * Coming back after the GPU was lost, or the page with it: phones take both from pages in the background or too large.
 * The game saves and one tap loads it again. After two losses in a minute it starts with less.
 */
import { isPhone } from "./phone";

const KEY = "vektor.losses";
const ALIVE = "vektor.alive";
const MINUTE = 60_000;
const MANY = 2;
/** The page notes that it lives this often; it was ended when the note is this fresh and nothing said goodbye. */
const BEAT = 5000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const lossesIn = (store: Store): number[] => {
  try {
    const kept: unknown = JSON.parse(store.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((t) => typeof t === "number") : [];
  } catch {
    return [];
  }
};
/** Private windows may refuse to store: then every loss is the first. */
const keep = (store: Store, key: string, value: string): void => {
  try {
    store.setItem(key, value);
  } catch {}
};

export function noteLoss(store: Store, now: number): void {
  keep(store, KEY, JSON.stringify([...lossesIn(store), now].slice(-MANY)));
}

/**
 * At the start of a page: whether to load less, because the last two losses came within a minute. It holds until the
 * tab is closed: with everything it would only happen again. A page that ended without a goodbye counts as a loss.
 */
export function startsLean(store: Store, now: number): boolean {
  const alive = Number(store.getItem(ALIVE));
  if (alive > 0 && now - alive < 2 * BEAT) noteLoss(store, now);
  store.removeItem(ALIVE);
  const losses = lossesIn(store);
  return losses.length >= MANY && losses.at(-1)! - losses[0]! <= MINUTE;
}

const stores = (): Store | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

let lean: boolean | undefined;
/** Whether this page loads less than its tier says: textures of half the size, small shadow maps. */
export function loadsLess(): boolean {
  if (lean !== undefined) return lean;
  const store = isPhone() ? stores() : undefined;
  if (!store) return (lean = false);
  lean = startsLean(store, Date.now());
  const beat = (): void => {
    if (document.visibilityState === "visible") keep(store, ALIVE, String(Date.now()));
  };
  const timer = setInterval(beat, BEAT);
  const goodbye = (): void => store.removeItem(ALIVE);
  addEventListener("pagehide", () => {
    clearInterval(timer);
    goodbye();
  });
  // A hidden page may be ended at any time, which is nothing to learn from.
  document.addEventListener("visibilitychange", () => (document.hidden ? goodbye() : beat()));
  beat();
  return lean;
}

const PANEL =
  "position:fixed;inset:0;z-index:40;display:grid;place-content:center;gap:0.75rem;padding:1.5rem;border:0;" +
  "background:rgb(5 8 12 / 88%);color:#eef3f8;font:1.1rem/1.5 system-ui,sans-serif;text-align:center";

/** Says that the graphics are gone; one tap anywhere, or a key, loads the page again. */
export function offerReload(again: () => void = () => location.reload()): void {
  const panel = document.createElement("button");
  panel.type = "button";
  panel.style.cssText = PANEL;
  const why = document.createElement("span");
  why.textContent = `Your ${isPhone() ? "phone" : "browser"} took the graphics away from the game.`;
  const what = document.createElement("strong");
  what.textContent = "Tap to go on";
  panel.append(why, what);
  panel.addEventListener("click", again, { once: true });
  document.body.append(panel);
  panel.focus();
}

/** A line at the top that goes by itself. */
export function sayLess(): void {
  const line = document.createElement("div");
  line.setAttribute("role", "status");
  line.textContent = "Running with simpler graphics, because the phone ran out of memory.";
  line.style.cssText =
    "position:fixed;z-index:30;left:50%;top:calc(0.75rem + env(safe-area-inset-top));translate:-50% 0;" +
    "padding:0.4rem 0.9rem;border-radius:6px;background:rgb(5 8 12 / 82%);color:#eef3f8;" +
    "font:0.9rem/1.4 system-ui,sans-serif;pointer-events:none";
  document.body.append(line);
  setTimeout(() => line.remove(), 8000);
}

/** For `createEngine`: saves, then offers to load again, at once if the player looks, else when they come back. */
export function onGpuLost(save?: () => void): () => void {
  return () => {
    save?.();
    const store = stores();
    // Taken while hidden is normal and says nothing about the memory.
    if (store && !document.hidden) noteLoss(store, Date.now());
    offerReload();
  };
}
