/** What this browser remembers. */
import { cleanName, type Ghost, packGhost, readGhost } from "./ghost";

export interface Saved {
  name: string;
  /** 0 easy, 1 fair, 2 fast. */
  level: number;
  volume: number;
  inside: boolean;
  /** The last city, its place in `CITIES`. */
  city: number;
  /** The best drive, by city. */
  bests: (Ghost | null)[];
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
    city: Math.round(between(raw["city"], 0, 15, 0)),
    // One alone is from the time when there was only New York.
    bests: (Array.isArray(raw["bests"]) ? raw["bests"] : [raw["best"]]).map((best: unknown) =>
      typeof best === "string" ? readGhost(best) : null,
    ),
  };
}
export function save(saved: Saved, storage: Pick<Storage, "setItem"> | undefined): void {
  try {
    storage?.setItem(
      KEY,
      JSON.stringify({
        ...saved,
        // Without holes, which would come back as null anyway.
        bests: Array.from(saved.bests, (best) => (best ? packGhost(best) : null)),
      }),
    );
  } catch {
    // private mode: it holds until the page goes
  }
}
