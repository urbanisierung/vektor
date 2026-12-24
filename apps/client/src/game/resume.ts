/** Keeps over a reload that a match was on: after a lost GPU the page goes straight back into it. */
const KEY = "deck9.resume";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const session = (): Store | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/** Online the server holds the match; alone a new one starts with the same settings. */
export function keepMatch(playing: boolean, store = session()): void {
  if (!playing) return;
  try {
    store?.setItem(KEY, "1");
  } catch {}
}

/** Whether to go on with a match, once. */
export function takeMatch(store = session()): boolean {
  try {
    const kept = store?.getItem(KEY) === "1";
    store?.removeItem(KEY);
    return kept;
  } catch {
    return false;
  }
}
