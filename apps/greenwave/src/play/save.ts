/** What this browser remembers. */
import { cleanName, type Ghost, packGhost, readGhost } from "./ghost";

export interface Saved {
  name: string;
  /** 0 easy, 1 fair, 2 fast. */
  level: number;
  volume: number;
  inside: boolean;
  best: Ghost | null;
}
const KEY = "vektor.greenwave";
const between = (v: unknown, low: number, high: number, usual: number): number =>
  typeof v === "number" && v >= low && v <= high ? v : usual;

export function load(storage: Pick<Storage, "getItem"> | undefined): Saved {
  let raw: Record<string, unknown> = {};
  try {
    raw = (JSON.parse(storage?.getItem(KEY) ?? "{}") ?? {}) as Record<string, unknown>;
  } catch {
    // not ours, or no storage
  }
  return {
    name: typeof raw["name"] === "string" ? cleanName(raw["name"]) : "",
    level: Math.round(between(raw["level"], 0, 2, 1)),
    volume: between(raw["volume"], 0, 1, 0.8),
    inside: raw["inside"] === true,
    best: typeof raw["best"] === "string" ? readGhost(raw["best"]) : null,
  };
}
export function save(saved: Saved, storage: Pick<Storage, "setItem"> | undefined): void {
  try {
    storage?.setItem(
      KEY,
      JSON.stringify({ ...saved, best: saved.best ? packGhost(saved.best) : null }),
    );
  } catch {
    // private mode: it holds until the page goes
  }
}
