/** What a phone needs from a game's page. All of it does nothing where the browser lacks the API. */
import { isPhone } from "@vektor/engine";
import "./phone.css";

export { isPhone };

const inField = (e: Event): boolean =>
  !!(e.target as Partial<Element> | null)?.closest?.("input, textarea, [contenteditable]");

/**
 * No pinch or double-tap zoom, selection, long-press menu or overscroll while playing. Panning is
 * left to the browser, so menus still scroll. Returns a stop function.
 */
export function holdStill(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  const abort = new AbortController();
  const signal = abort.signal;
  root.classList.add("still");
  doc.documentElement.classList.add("still");
  // Safari's pinch.
  doc.addEventListener("gesturestart", (e) => e.preventDefault(), { signal });
  root.addEventListener("contextmenu", (e) => void (inField(e) || e.preventDefault()), { signal });
  return () => {
    abort.abort();
    root.classList.remove("still");
    doc.documentElement.classList.remove("still");
  };
}

/** Asks an upright phone to be turned, until it is or the player plays upright. */
export function askLandscape(text = "Turn your phone sideways", win: Window = window): () => void {
  const upright = win.matchMedia?.("(orientation: portrait)");
  if (!upright || !isPhone(win)) return () => {};
  const doc = win.document;
  const notice = doc.createElement("div");
  notice.className = "turn";
  const words = doc.createElement("p");
  words.textContent = text;
  const anyway = doc.createElement("button");
  anyway.type = "button";
  anyway.textContent = "Play upright anyway";
  notice.append(words, anyway);

  const abort = new AbortController();
  const signal = abort.signal;
  let dismissed = false;
  const update = (): void => {
    if (upright.matches && !dismissed) doc.body.append(notice);
    else notice.remove();
  };
  anyway.addEventListener(
    "click",
    () => {
      dismissed = true;
      update();
    },
    { signal },
  );
  upright.addEventListener("change", update, { signal });
  update();
  // Only some browsers allow it, and mostly only in full screen. `lock` is missing from the DOM types.
  const orientation = win.screen?.orientation as { lock?(to: string): Promise<void> } | undefined;
  orientation?.lock?.("landscape").catch(() => {});
  return () => {
    abort.abort();
    notice.remove();
  };
}

/** Keeps the screen on while the page is visible. Returns a stop function. */
export function keepAwake(win: Window = window): () => void {
  const wakeLock = (win.navigator as Partial<Navigator> | undefined)?.wakeLock;
  if (!wakeLock) return () => {};
  const doc = win.document;
  const abort = new AbortController();
  let sentinel: WakeLockSentinel | null = null;
  const drop = (): void => void sentinel?.release().catch(() => {});
  const ask = (): void => {
    if (doc.visibilityState !== "visible") return;
    wakeLock.request("screen").then(
      (got) => {
        sentinel = got;
        if (abort.signal.aborted) drop();
      },
      () => {},
    );
  };
  doc.addEventListener("visibilitychange", ask, { signal: abort.signal });
  ask();
  return () => {
    abort.abort();
    drop();
  };
}

/**
 * Phones start sound only on a touch, and iOS "interrupts" it for calls and the like. Resumes at the
 * next touch or key and when the page returns. Returns a stop function.
 */
export function resumeSound(context: AudioContext, win: Window = window): () => void {
  const abort = new AbortController();
  const options = { capture: true, signal: abort.signal };
  const resume = (): void => {
    const state: string = context.state;
    if (state === "suspended" || state === "interrupted") context.resume().catch(() => {});
  };
  for (const type of ["pointerup", "touchend", "keydown"])
    win.addEventListener(type, resume, options);
  win.document.addEventListener(
    "visibilitychange",
    () => {
      if (win.document.visibilityState === "visible") resume();
    },
    options,
  );
  return () => abort.abort();
}

/** A short shake where the browser has it (Android). Never needed to play. */
export function buzz(pattern: number | number[] = 20, win: Window = window): void {
  const nav = win.navigator as Partial<Navigator> | undefined;
  // Chrome refuses before the first tap and says so in the console.
  if (nav?.userActivation?.hasBeenActive === false) return;
  nav?.vibrate?.(pattern);
}

/** All of it for a game that draws: still page, sideways, screen on. */
export function readyPhone(): void {
  if (!isPhone()) return;
  holdStill(document.body);
  askLandscape();
  keepAwake();
}
