import type { Tier } from "@vektor/engine";
import { Mode } from "@vektor/tag-wasm";

export const ACTIONS = [
  "forward",
  "back",
  "left",
  "right",
  "jump",
  "crouch",
  "lunge",
  "pause",
] as const;
export type Action = (typeof ACTIONS)[number];

/** `KeyboardEvent.code` values per action, and "Mouse0".."Mouse4" for `MouseEvent.button`. */
export type Bindings = Record<Action, string[]>;

export interface Settings {
  name: string;
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  /** 0..1 */
  volume: number;
  /** 0.2..3 */
  sensitivity: number;
  /** Vertical degrees, 55..95. */
  fov: number;
  invertY: boolean;
  headBob: boolean;
  /** `Mode` in tag-wasm. */
  mode: number;
  /** In a solo match, 1..7. */
  bots: number;
  /** 0 easy, 1 normal, 2 hard. */
  skill: number;
  bindings: Bindings;
}

const DEFAULT_BINDINGS: Readonly<Bindings> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space"],
  crouch: ["ControlLeft", "KeyC", "ShiftLeft"],
  lunge: ["Mouse0", "KeyF"],
  pause: ["Escape", "KeyP"],
};

const KEY = "tag.settings";
const TIERS: readonly string[] = ["phone", "low", "medium", "high", "ultra"];

export function defaultSettings(): Settings {
  const bindings = {} as Bindings;
  for (const a of ACTIONS) bindings[a] = [...DEFAULT_BINDINGS[a]];
  return {
    name: "",
    tier: null,
    volume: 0.8,
    sensitivity: 1,
    fov: 72,
    invertY: false,
    headBob: true,
    mode: Mode.hotPotato,
    bots: 5,
    skill: 1,
    bindings,
  };
}

const within = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;
const whole = (v: unknown, min: number, max: number): v is number =>
  within(v, min, max) && Number.isInteger(v);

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
  if (within(r["volume"], 0, 1)) out.volume = r["volume"];
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  if (within(r["fov"], 55, 95)) out.fov = r["fov"];
  if (typeof r["invertY"] === "boolean") out.invertY = r["invertY"];
  if (typeof r["headBob"] === "boolean") out.headBob = r["headBob"];
  if (whole(r["mode"], 0, 1)) out.mode = r["mode"];
  if (whole(r["bots"], 1, 7)) out.bots = r["bots"];
  if (whole(r["skill"], 0, 2)) out.skill = r["skill"];
  const b = r["bindings"] as Record<string, unknown> | null | undefined;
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
