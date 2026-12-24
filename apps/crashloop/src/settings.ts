/** What the player chose in the menu, kept in the browser. */
import type { Tier } from "@vektor/engine";

export const ACTIONS = [
  "forward",
  "back",
  "left",
  "right",
  "run",
  "crouch",
  "jump",
  "use",
  "phone",
  "book",
  "map",
  "hint",
  "pause",
] as const;
export type Action = (typeof ACTIONS)[number];

/** `KeyboardEvent.code` values per action. */
export type Bindings = Record<Action, readonly string[]>;

export interface Settings {
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  /** 0..1 */
  volume: number;
  /** Factor on mouse and stick look, 0.2..3. */
  sensitivity: number;
  invertY: boolean;
  /** Pixels, 12..22. */
  textSize: number;
  /** Pixels, 10..26. 0 fits the terminal to its window. */
  terminalSize: number;
  /** Less motion. */
  calm: boolean;
  bindings: Bindings;
}

export const DEFAULT_BINDINGS: Readonly<Bindings> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  run: ["ShiftLeft", "ShiftRight"],
  crouch: ["KeyC"],
  jump: ["Space"],
  use: ["KeyE"],
  phone: ["KeyF"],
  book: ["KeyB"],
  map: ["KeyM"],
  hint: ["KeyH"],
  pause: ["Escape", "KeyP"],
};

const KEY = "crashloop.settings";
const TIERS: readonly string[] = ["phone", "low", "medium", "high", "ultra"];

const prefersCalm = (): boolean =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function defaultSettings(calm: boolean = prefersCalm()): Settings {
  return {
    tier: null,
    volume: 0.8,
    sensitivity: 1,
    invertY: false,
    textSize: 15,
    terminalSize: 0,
    calm,
    bindings: { ...DEFAULT_BINDINGS },
  };
}

/** Why a key cannot be bound, or null. */
function refusal(code: string): string | null {
  if (code === "Escape") return "Esc is how you get out of things. It stays.";
  if (code === "Tab") return "Tab completes commands. It has a job.";
  if (/^(Control|Meta)/.test(code)) return "Ctrl + W closes the tab. We have all been there.";
  if (/^F\d+$/.test(code)) return "F keys belong to your browser. It gets upset.";
  return null;
}

/** Gives `code` to `action` and takes it from every other one. */
export function rebind(
  bindings: Readonly<Bindings>,
  action: Action,
  code: string,
): { bindings: Bindings; refused: string | null } {
  const refused = refusal(code);
  const out = { ...bindings };
  if (refused) return { bindings: out, refused };
  for (const other of ACTIONS) out[other] = out[other].filter((c) => c !== code);
  out[action] = action === "pause" ? ["Escape", code] : [code];
  return { bindings: out, refused };
}

export function actionOf(code: string, bindings: Readonly<Bindings>): Action | null {
  for (let i = 0; i < ACTIONS.length; i++)
    if (bindings[ACTIONS[i]!].includes(code)) return ACTIONS[i]!;
  return null;
}

const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && value >= min && value <= max;

/** Stored values are untrusted: anything of the wrong shape falls back to the default. */
export function loadSettings(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
  calm: boolean = prefersCalm(),
): Settings {
  const out = defaultSettings(calm);
  let raw: unknown;
  try {
    raw = JSON.parse(storage?.getItem(KEY) ?? "null");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (typeof r["tier"] === "string" && TIERS.includes(r["tier"])) out.tier = r["tier"] as Tier;
  if (within(r["volume"], 0, 1)) out.volume = r["volume"];
  if (within(r["sensitivity"], 0.2, 3)) out.sensitivity = r["sensitivity"];
  if (typeof r["invertY"] === "boolean") out.invertY = r["invertY"];
  if (within(r["textSize"], 12, 22)) out.textSize = r["textSize"];
  if (r["terminalSize"] === 0 || within(r["terminalSize"], 10, 26))
    out.terminalSize = r["terminalSize"];
  if (typeof r["calm"] === "boolean") out.calm = r["calm"];
  const stored = r["bindings"] as Record<string, unknown> | null | undefined;
  for (const action of ACTIONS) {
    const codes = stored?.[action];
    if (!Array.isArray(codes) || !codes.every((c) => typeof c === "string")) continue;
    // Esc only ever pauses, and keys that cannot be bound stay unbound.
    const usable = codes.filter((c) => refusal(c) === null);
    if (action === "pause") out.bindings.pause = ["Escape", ...usable];
    else if (usable.length > 0 || codes.every((c) => c === "Escape")) out.bindings[action] = usable;
  }
  return out;
}

export function saveSettings(
  settings: Readonly<Settings>,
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
