import type { Tier } from "@vektor/engine";
import { ACTIONS, type Action, type Bindings, type PadBindings, type Settings } from "./api";

const KEY = "longshadow.settings";
const TIERS: readonly string[] = ["phone", "low", "medium", "high", "ultra"];

const DEFAULT_BINDINGS: Readonly<Bindings> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space"],
  sprint: ["ShiftLeft"],
  strike: ["Mouse0"],
  guard: ["Mouse2"],
  dodge: ["ControlLeft", "KeyC"],
  use: ["KeyE"],
  lock: ["Mouse1", "KeyT"],
  lamp: ["KeyF"],
  parasol: ["KeyR"],
  hour: ["KeyQ"],
  map: ["KeyM"],
  journal: ["KeyJ"],
  pause: ["Escape", "KeyP"],
};

/** The left stick moves, so movement needs no buttons. */
const DEFAULT_PAD: Readonly<PadBindings> = {
  forward: [],
  back: [],
  left: [],
  right: [],
  jump: [0],
  sprint: [10],
  strike: [7, 3],
  guard: [6],
  dodge: [1],
  // X, as the story reads it.
  use: [2],
  lock: [11],
  lamp: [4],
  parasol: [12],
  hour: [5],
  map: [8],
  journal: [15],
  pause: [9],
};

export function defaultSettings(): Settings {
  const bindings = {} as Bindings;
  const pad = {} as PadBindings;
  for (const a of ACTIONS) {
    bindings[a] = [...DEFAULT_BINDINGS[a]];
    pad[a] = [...DEFAULT_PAD[a]];
  }
  return {
    tier: null,
    volume: { master: 0.8, effects: 1, ambience: 1, music: 0.8 },
    sensitivity: 1,
    fov: 60,
    invertY: false,
    toggle: { sprint: false, guard: false, hour: false },
    reducedMotion: false,
    textScale: 1,
    bindings,
    pad,
  };
}

/** Gives `code` to `action` alone: it replaces what the action had and leaves every other one. */
export function rebind<T>(bindings: Record<Action, T[]>, action: Action, code: T): void {
  for (const a of ACTIONS) bindings[a] = bindings[a].filter((c) => c !== code);
  bindings[action] = [code];
}

const within = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
const isCode = (c: unknown): boolean => typeof c === "string";
const isButton = (c: unknown): boolean => within(c, 0, 31) && Number.isInteger(c);

/** Stored values are untrusted: anything of the wrong shape falls back to the default. */
export function loadSettings(storage: Pick<Storage, "getItem"> | null = safeStorage()): Settings {
  const out = defaultSettings();
  let r: Record<string, unknown>;
  try {
    r = object(JSON.parse(storage?.getItem(KEY) ?? "null"));
  } catch {
    return out;
  }
  if (typeof r["tier"] === "string" && TIERS.includes(r["tier"])) out.tier = r["tier"] as Tier;
  const volume = object(r["volume"]);
  for (const k of ["master", "effects", "ambience", "music"] as const) {
    if (within(volume[k], 0, 1)) out.volume[k] = volume[k];
  }
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  if (within(r["fov"], 45, 80)) out.fov = r["fov"];
  if (typeof r["invertY"] === "boolean") out.invertY = r["invertY"];
  const toggle = object(r["toggle"]);
  for (const k of ["sprint", "guard", "hour"] as const) {
    if (typeof toggle[k] === "boolean") out.toggle[k] = toggle[k];
  }
  if (typeof r["reducedMotion"] === "boolean") out.reducedMotion = r["reducedMotion"];
  if (within(r["textScale"], 0.85, 1.6)) out.textScale = r["textScale"];
  const bindings = object(r["bindings"]);
  const pad = object(r["pad"]);
  for (const a of ACTIONS) {
    const codes = bindings[a];
    if (Array.isArray(codes) && codes.every(isCode)) out.bindings[a] = codes as string[];
    const buttons = pad[a];
    if (Array.isArray(buttons) && buttons.every(isButton)) out.pad[a] = buttons as number[];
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

export function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
