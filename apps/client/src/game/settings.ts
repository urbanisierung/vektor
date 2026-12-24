import type { Tier } from "@vektor/engine";

export const ACTIONS = [
  "throttle",
  "brake",
  "left",
  "right",
  "handbrake",
  "boost",
  "horn",
  "reset",
  "lookBack",
  "pause",
] as const;
export type Action = (typeof ACTIONS)[number];

/** `KeyboardEvent.code` values per action. */
export type Bindings = Record<Action, string[]>;

export interface Settings {
  name: string;
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  /** 0..=1 */
  volume: number;
  /** `Mode` in sim-wasm. */
  mode: number;
  /** AI cars in a solo match, 0..=7; 0 is free drive. */
  opponents: number;
  /** 0 easy, 1 normal, 2 hard. */
  skill: number;
  bindings: Bindings;
}

export const DEFAULT_BINDINGS: Readonly<Bindings> = {
  throttle: ["KeyW", "ArrowUp"],
  brake: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  handbrake: ["Space"],
  boost: ["ShiftLeft", "ShiftRight"],
  horn: ["KeyH"],
  reset: ["KeyR"],
  lookBack: ["KeyC"],
  pause: ["Escape", "KeyP"],
};

const KEY = "deck9.settings";
const TIERS: readonly string[] = ["phone", "low", "medium", "high", "ultra"];

export function defaultSettings(): Settings {
  const bindings = {} as Bindings;
  for (const a of ACTIONS) bindings[a] = [...DEFAULT_BINDINGS[a]];
  return { name: "", tier: null, volume: 0.8, mode: 0, opponents: 5, skill: 1, bindings };
}

const whole = (v: unknown, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;

/** Stored values are untrusted: anything of the wrong shape falls back to the default. */
export function loadSettings(storage: Pick<Storage, "getItem"> | null = safeStorage()): Settings {
  const out = defaultSettings();
  let raw: unknown;
  try {
    raw = JSON.parse(storage?.getItem(KEY) ?? "null");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (typeof r["name"] === "string") out.name = r["name"].slice(0, 16);
  if (typeof r["tier"] === "string" && TIERS.includes(r["tier"])) out.tier = r["tier"] as Tier;
  const volume = r["volume"];
  if (typeof volume === "number" && volume >= 0 && volume <= 1) out.volume = volume;
  if (whole(r["opponents"], 7)) out.opponents = r["opponents"];
  if (whole(r["skill"], 2)) out.skill = r["skill"];
  if (whole(r["mode"], 2)) out.mode = r["mode"];
  const b = r["bindings"] as Record<string, unknown> | undefined;
  for (const a of ACTIONS) {
    const codes = b?.[a];
    if (Array.isArray(codes) && codes.every((c) => typeof c === "string")) out.bindings[a] = codes;
  }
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

function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
