import type { Tier } from "@vektor/engine";
import { Side as Sides } from "@vektor/heist-wasm";

export const ACTIONS = [
  "forward",
  "back",
  "left",
  "right",
  "up",
  "down",
  "special",
  "fire",
  "view",
  "map",
  "next",
  "previous",
  "pause",
] as const;
export type Action = (typeof ACTIONS)[number];

/** `KeyboardEvent.code` values per action. The left mouse button always fires too. */
export type Bindings = Record<Action, string[]>;

export type Side = "any" | "drone" | "security";

/** The option for `Sim.solo`. */
export const sideOption = (side: Side): number =>
  side === "security" ? Sides.security : side === "drone" ? Sides.drone : Sides.turns;

export interface Settings {
  name: string;
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  /** 0..1 */
  volume: number;
  /** "any" takes turns, flying first. */
  side: Side;
  /** 0 easy, 1 normal, 2 hard. */
  skill: number;
  /** Factor on mouse, stick and finger look, 0.2..3. */
  sensitivity: number;
  invertY: boolean;
  bindings: Bindings;
}

export const DEFAULT_BINDINGS: Readonly<Bindings> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  up: ["Space"],
  down: ["ControlLeft", "KeyC"],
  special: ["KeyE"],
  fire: ["KeyF"],
  view: ["KeyV"],
  map: ["KeyM"],
  next: ["KeyX"],
  previous: ["KeyZ"],
  pause: ["Escape", "KeyP"],
};

const KEY = "heist.settings";
const TIERS: readonly string[] = ["phone", "low", "medium", "high", "ultra"];
const SIDES: readonly string[] = ["any", "drone", "security"];

export function defaultSettings(): Settings {
  const bindings = {} as Bindings;
  for (const a of ACTIONS) bindings[a] = [...DEFAULT_BINDINGS[a]];
  return {
    name: "",
    tier: null,
    volume: 0.8,
    side: "any",
    skill: 1,
    sensitivity: 1,
    invertY: false,
    bindings,
  };
}

const within = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;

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
  if (typeof r["side"] === "string" && SIDES.includes(r["side"])) out.side = r["side"] as Side;
  if (within(r["volume"], 0, 1)) out.volume = r["volume"];
  if (within(r["skill"], 0, 2) && Number.isInteger(r["skill"])) out.skill = r["skill"];
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  if (typeof r["invertY"] === "boolean") out.invertY = r["invertY"];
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

/** A `KeyboardEvent.code` as it is printed on a key. */
export function keyName(code: string): string {
  return code
    .replace(/^Key|^Digit/, "")
    .replace(/^Arrow(.*)/, "$1 arrow")
    .replace(/^(Shift|Control|Alt)(Left|Right)$/, "$2 $1")
    .replace("Control", "Ctrl")
    .replace("Escape", "Esc");
}
