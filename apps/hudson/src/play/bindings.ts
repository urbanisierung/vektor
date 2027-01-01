/** Which key does what in flight. What the player has not changed stays as it was, both of two keys. */
export const ACTIONS = {
  down: { what: "Nose down", codes: ["ArrowUp", "KeyW"] },
  up: { what: "Nose up", codes: ["ArrowDown", "KeyS"] },
  left: { what: "Bank left", codes: ["ArrowLeft", "KeyA"] },
  right: { what: "Bank right", codes: ["ArrowRight", "KeyD"] },
  rudderLeft: { what: "Rudder left", codes: ["KeyQ"] },
  rudderRight: { what: "Rudder right", codes: ["KeyE"] },
  more: { what: "More power", codes: ["ShiftLeft", "ShiftRight"] },
  less: { what: "Less power", codes: ["ControlLeft", "ControlRight"] },
  flapsOut: { what: "Flaps out", codes: ["KeyF"] },
  flapsIn: { what: "Flaps in", codes: ["KeyR"] },
  brakes: { what: "Brakes", codes: ["Space"] },
  picture: { what: "Photograph a sight", codes: ["KeyC"] },
} as const satisfies Record<string, { what: string; codes: readonly string[] }>;
export type Action = keyof typeof ACTIONS;
export const ACTION_NAMES = Object.keys(ACTIONS) as Action[];
/** Only what the player has changed. */
export type Keys = Partial<Record<Action, string>>;

const FREE =
  /^(?:Key[A-Z]|Digit[04-9]|Numpad\w{1,9}|Arrow(?:Up|Down|Left|Right)|(?:Shift|Control)(?:Left|Right)|Space|Comma|Period|Semicolon|Quote|Bracket(?:Left|Right)|Minus|Equal|Backquote|Backslash)$/;
/** These do something else in the page: `flow.ts`, `bind.ts`, the school. */
const TAKEN = new Set("BGHIJLMNOPTVX".split("").map((k) => `Key${k}`));

/** Whether a key may be chosen for flying. */
export const canBind = (code: string): boolean => FREE.test(code) && !TAKEN.has(code);

/** The keys of every action. A key that was given away no longer does what it did. */
export function codesOf(keys: Keys): Record<Action, readonly string[]> {
  const given = new Set(Object.values(keys));
  const out = {} as Record<Action, readonly string[]>;
  for (const action of ACTION_NAMES) {
    const own = keys[action];
    out[action] = own ? [own] : ACTIONS[action].codes.filter((code) => !given.has(code));
  }
  return out;
}

/** Gives a key to an action; whoever had chosen it before goes back to what it was. A new object. */
export function bind(keys: Keys, action: Action, code: string): Keys {
  const next: Keys = {};
  for (const other of ACTION_NAMES) {
    const had = keys[other];
    if (had && had !== code && other !== action) next[other] = had;
  }
  const { codes }: { codes: readonly string[] } = ACTIONS[action];
  // Its own first key is no change.
  if (codes[0] !== code) next[action] = code;
  return next;
}

/** From storage: anything may be in it. */
export function parseKeys(from: unknown): Keys {
  let out: Keys = {};
  if (typeof from !== "object" || from === null) return out;
  for (const action of ACTION_NAMES) {
    const code: unknown = Object.hasOwn(from, action)
      ? (from as Record<string, unknown>)[action]
      : undefined;
    if (typeof code === "string" && canBind(code)) out = bind(out, action, code);
  }
  return out;
}

const NAMES: Readonly<Record<string, string>> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
};
/** As it stands on the key, for an English keyboard. */
export const keyName = (code: string): string =>
  NAMES[code] ?? code.replace(/^(?:Key|Digit)/, "").replace(/^Numpad/, "Num ");
/** The first key of an action, or "none". */
export const keyFor = (keys: Keys, action: Action): string => {
  const code = codesOf(keys)[action][0];
  return code ? keyName(code) : "none";
};

const STICK = ["down", "up", "left", "right"] as const;
/**
 * A text in the player's own keys: `{more}`, `{flapsOut}` and every other action stand for the key that does it now,
 * `{stick}` for "Arrows" or for the four keys that took their place. What is no action stays as it is written.
 */
export const inOwnKeys = (text: string, keys: Keys): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (name === "stick")
      return STICK.some((action) => !codesOf(keys)[action][0]?.startsWith("Arrow"))
        ? STICK.map((action) => keyFor(keys, action)).join(" ")
        : "Arrows";
    return Object.hasOwn(ACTIONS, name) ? keyFor(keys, name as Action) : whole;
  });
