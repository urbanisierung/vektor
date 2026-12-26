/** What is kept between visits. A browser that keeps nothing still plays. */
export interface Saved {
  /** The fewest beats each closed case has taken. */
  best: Record<string, number>;
  muted: boolean;
}

const KEY = "happypath";

export function load(store: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): Saved {
  try {
    const { best, muted } = JSON.parse(store?.getItem(KEY) ?? "{}") as Partial<Saved>;
    return { best: best && typeof best === "object" ? best : {}, muted: muted === true };
  } catch {
    return { best: {}, muted: false };
  }
}

export function save(
  saved: Saved,
  store: Pick<Storage, "setItem"> | undefined = globalThis.localStorage,
): void {
  try {
    store?.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private windows may refuse.
  }
}

export const closeCase = (saved: Saved, id: string, beats: number): Saved => ({
  ...saved,
  best: { ...saved.best, [id]: Math.min(beats, saved.best[id] ?? Infinity) },
});
