import type { Tier } from "@vektor/engine";
import type { Settings } from "./api";
import { parseKeys } from "./bindings";

const KEY = "hudson.settings";
const TIERS = [
  ["auto", "Automatic"],
  ["phone", "Phone"],
  ["low", "Low"],
  ["medium", "Medium"],
  ["high", "High"],
  ["ultra", "Ultra"],
] as const satisfies readonly (readonly [Tier | "auto", string])[];

/** What the menu offers: "Phone" only on one. */
export const tierChoices = (phone: boolean) => TIERS.filter(([v]) => phone || v !== "phone");

export function defaultSettings(): Settings {
  return {
    tier: null,
    volume: { master: 0.8, engine: 1, world: 1, music: 0.7 },
    units: "aviation",
    assist: "easy",
    tilt: false,
    invertY: false,
    sensitivity: 1,
    air: 0.4,
    reducedMotion: false,
    textScale: 1,
    music: true,
    cockpit: false,
    voice: false,
    keys: {},
  };
}

const within = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};

/** Stored values are untrusted: anything of the wrong shape falls back to the default. */
export function loadSettings(storage: Pick<Storage, "getItem"> | null = safeStorage()): Settings {
  const out = defaultSettings();
  let r: Record<string, unknown>;
  try {
    r = object(JSON.parse(storage?.getItem(KEY) ?? "null"));
  } catch {
    return out;
  }
  if (TIERS.some(([v]) => v === r["tier"] && v !== "auto")) out.tier = r["tier"] as Tier;
  const volume = object(r["volume"]);
  for (const k of ["master", "engine", "world", "music"] as const) {
    if (within(volume[k], 0, 1)) out.volume[k] = volume[k];
  }
  if (r["units"] === "aviation" || r["units"] === "metric") out.units = r["units"];
  if (r["assist"] === "easy" || r["assist"] === "real") out.assist = r["assist"];
  for (const k of ["tilt", "invertY", "reducedMotion", "music", "cockpit", "voice"] as const) {
    if (typeof r[k] === "boolean") out[k] = r[k];
  }
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  out.keys = parseKeys(r["keys"]);
  if (within(r["air"], 0, 1.5)) out.air = r["air"];
  if (within(r["textScale"], 0.85, 1.6)) out.textScale = r["textScale"];
  return out;
}

export function saveSettings(
  settings: Settings,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
): void {
  try {
    storage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode or a full quota: play on without remembering.
  }
}

export function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
