/**
 * The ground and the sky are read from the sim once, when the page starts. A city on another land is therefore carried
 * over a reload: kept for this tab, and loaded again before the picture is made.
 */
import type { City } from "@vektor/wayleave-wasm";

const KEY = "wayleave.handoff";

export interface Handoff {
  bytes: Uint8Array;
  name: string;
  /** Scenario whose opening is still to be told, or 0. */
  opening: number;
  /** The lesson goes with it. */
  learn?: boolean;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Tells one land from another. */
export function landKey(city: Pick<City, "heights">): number {
  const heights = city.heights();
  let key = 1;
  for (let i = 0; i < heights.length; i += 97)
    key = (Math.imul(key, 31) + Math.round(heights[i]! * 8)) | 0;
  return key;
}

export function put(handoff: Handoff, storage: Store = sessionStorage): boolean {
  let text = "";
  for (let i = 0; i < handoff.bytes.length; i += 0x8000)
    text += String.fromCharCode(...handoff.bytes.subarray(i, i + 0x8000));
  try {
    storage.setItem(KEY, JSON.stringify({ ...handoff, bytes: btoa(text) }));
    return true;
  } catch {
    return false;
  }
}

export function take(storage?: Store): Handoff | null {
  try {
    const from = storage ?? sessionStorage;
    const found = from.getItem(KEY);
    if (found === null) return null;
    from.removeItem(KEY);
    const { bytes, name, opening, learn } = JSON.parse(found) as Handoff & { bytes: string };
    return {
      bytes: Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)),
      name: String(name),
      opening: Number(opening) || 0,
      ...(learn === true && { learn }),
    };
  } catch {
    return null;
  }
}

let arrived: Handoff | null = null;
/** At start, before the picture: the city that was carried over, loaded into the sim. */
export function arrive(city: Pick<City, "load">): void {
  const found = take();
  if (found && city.load(found.bytes)) arrived = found;
}
export const arrival = (): Handoff | null => arrived;
