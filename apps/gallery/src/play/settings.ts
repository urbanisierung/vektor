/** What a visitor has chosen and found, kept in the browser. */
import type { Tier } from "@vektor/engine";

export interface Settings {
  volume: number;
  sensitivity: number;
  voice: boolean;
  /** Without the movements of the head. */
  calm: boolean;
  tier: Tier | "auto";
  found: number[];
}
const KEY = "after-hours";
const DEFAULTS: Settings = {
  volume: 0.8,
  sensitivity: 1,
  voice: true,
  calm: false,
  tier: "auto",
  found: [],
};

const within = (v: unknown, a: number, b: number): v is number =>
  typeof v === "number" && v >= a && v <= b;

/** Takes over only what fits. */
export function parse(text: string | null): Settings {
  const out: Settings = { ...DEFAULTS, found: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? "{}");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (within(r["volume"], 0, 1)) out.volume = r["volume"];
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  if (typeof r["voice"] === "boolean") out.voice = r["voice"];
  if (typeof r["calm"] === "boolean") out.calm = r["calm"];
  if (["auto", "phone", "low", "medium", "high", "ultra"].includes(r["tier"] as string))
    out.tier = r["tier"] as Settings["tier"];
  if (Array.isArray(r["found"]))
    out.found = r["found"].filter((v): v is number => within(v, 0, 99));
  return out;
}
export function load(): Settings {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return parse(null);
  }
}
export function save(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows may refuse; the visit goes on.
  }
}
