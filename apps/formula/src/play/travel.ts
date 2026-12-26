/** From one circuit to another: a page holds one of them, so that a phone never has to hold two. */
import { CIRCUITS } from "../circuits";
import type { Run } from "./flow";

const KEY = "purple-sector.run";

/** Loads the page of the circuit of `run`, which begins there. */
export function travel(run: Run, disk: Pick<Storage, "setItem"> = sessionStorage): void {
  try {
    disk.setItem(KEY, JSON.stringify(run));
  } catch {
    // Forbidden: there it starts with the usual race.
  }
  const to = new URL(location.href);
  // `go`: nobody flies along the grid of a lap alone.
  to.search = `?track=${run.track}${run.mode === "trial" || run.qualify ? "&go" : ""}`;
  location.assign(to);
}

/** What was chosen on the page before, once. */
export function arrival(
  track: number,
  disk: Pick<Storage, "getItem" | "removeItem"> = sessionStorage,
): Run | null {
  try {
    const text = disk.getItem(KEY);
    disk.removeItem(KEY);
    // Loaded again by hand, the page begins as always.
    if (text) globalThis.history?.replaceState(null, "", `?track=${track}`);
    const run = JSON.parse(text ?? "null") as Run | null;
    return run && run.track === track && CIRCUITS[track] ? run : null;
  } catch {
    return null;
  }
}
