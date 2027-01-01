/** What the hands do, said for the device in use: a lesson writes "{pull} a little", keys, mouse, pad and fingers each read their own. */
import { deviceNow } from "@vektor/shell";
import { type Action, ACTIONS, codesOf, keyFor, type Keys } from "../play/bindings";

export type Hand = "keys" | "mouse" | "pad" | "touch";

type Said = Readonly<Record<Hand, string>>;
const same = (text: string): Said => ({ keys: text, mouse: text, pad: text, touch: text });

/** `yoke` and `throttle` become what the machine has. */
const ACTS = {
  pull: {
    keys: "↓ or S",
    mouse: "pull the yoke down",
    pad: "left stick back",
    touch: "right thumb down",
  },
  push: {
    keys: "↑ or W",
    mouse: "push the yoke up",
    pad: "left stick forward",
    touch: "right thumb up",
  },
  left: {
    keys: "← or A",
    mouse: "drag the yoke left",
    pad: "left stick left",
    touch: "right thumb left",
  },
  right: {
    keys: "→ or D",
    mouse: "drag the yoke right",
    pad: "left stick right",
    touch: "right thumb right",
  },
  bank: { keys: "← →", mouse: "drag the yoke", pad: "left stick", touch: "right thumb" },
  steer: { keys: "arrow keys", mouse: "drag the yoke", pad: "left stick", touch: "right thumb" },
  letgo: { ...same("let go"), touch: "lift your right thumb" },
  pedals: {
    keys: "Q and E",
    mouse: "hold a pedal",
    pad: "right stick sideways",
    touch: "left thumb sideways",
  },
  leftpedal: {
    keys: "Q",
    mouse: "hold the left pedal",
    pad: "right stick left",
    touch: "left thumb left",
  },
  rightpedal: {
    keys: "E",
    mouse: "hold the right pedal",
    pad: "right stick right",
    touch: "left thumb right",
  },
  power: {
    keys: "Shift and Ctrl",
    mouse: "drag the throttle",
    pad: "RT and LT",
    touch: "lever at the left edge",
  },
  more: {
    keys: "Shift",
    mouse: "throttle up",
    pad: "RT",
    touch: "lever up",
  },
  less: {
    keys: "Ctrl",
    mouse: "throttle down",
    pad: "LT",
    touch: "lever down",
  },
  flaps: {
    keys: "hold F",
    mouse: "drag the flap lever down",
    pad: "hold RB",
    touch: "hold Flaps down",
  },
  clean: {
    keys: "hold R",
    mouse: "drag the flap lever up",
    pad: "hold LB",
    touch: "hold Flaps up",
  },
  brakes: { keys: "hold Space", mouse: "hold Space", pad: "hold A", touch: "hold Brakes" },
  engine: {
    keys: "key I",
    mouse: "click the marked key",
    pad: "key I on the keyboard",
    touch: "tap the marked key",
  },
  parking: {
    keys: "key B",
    mouse: "click the marked handle",
    pad: "key B on the keyboard",
    touch: "tap the marked handle",
  },
} as const satisfies Record<string, Said>;
export type Act = keyof typeof ACTS;

/** With up and down swapped in the settings, what pulls now pushes. */
const SWAPPED: Partial<Record<string, Act>> = { pull: "push", push: "pull" };
/** What a machine calls them, by `Aircraft`. */
const PARTS = [
  ["yoke", "throttle"],
  ["wheel", "lever"],
  ["stick", "lever"],
] as const;

/** What a player may have put on other keys. */
const BOUND: Partial<Record<Act, readonly Action[]>> = {
  pull: ["up"],
  push: ["down"],
  left: ["left"],
  right: ["right"],
  bank: ["left", "right"],
  steer: ["left", "right", "up", "down"],
  pedals: ["rudderLeft", "rudderRight"],
  leftpedal: ["rudderLeft"],
  rightpedal: ["rudderRight"],
  power: ["more", "less"],
  more: ["more"],
  less: ["less"],
  flaps: ["flapsOut"],
  clean: ["flapsIn"],
  brakes: ["brakes"],
};
/** An act by keys: as written above, or the keys that the player has chosen. */
function byKeys(act: Act, keys: Keys): string {
  const said = ACTS[act].keys;
  const bound = BOUND[act];
  if (!bound) return said;
  const now = codesOf(keys);
  if (bound.every((a) => now[a].length === ACTIONS[a].codes.length && !keys[a])) return said;
  const names = bound.map((a) => keyFor(keys, a));
  const text = names.length === 2 ? names.join(" and ") : names.join(" ");
  return said.startsWith("hold ") ? `hold ${text}` : text;
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * "{more}, then {pull} a little" for a hand and a machine. An unknown word in braces is a mistake of the lesson.
 * `swapped`: up and down the other way round; `keys`: what the player has changed.
 */
export function howFor(
  text: string,
  hand: Hand,
  aircraft: number,
  swapped = false,
  keys: Keys = {},
): string {
  const [yoke, throttle] = PARTS[aircraft] ?? PARTS[0];
  return capital(
    text.replace(/\{(\w+)\}/g, (_, word: string) => {
      const name = ((swapped && SWAPPED[word]) || word) as Act;
      const act = ACTS[name] as Said | undefined;
      if (!act) throw new Error(`no act "${word}"`);
      if (hand === "keys") return byKeys(name, keys);
      return hand === "mouse"
        ? act.mouse.replace("yoke", yoke).replace("throttle", throttle)
        : act[hand];
    }),
  );
}

const LEVER_FIRST = /^\{(?:less|more|power)\}(?:, then |, and |, | and )(?=\{)/;
const LEVER_LAST = /(?<=\}[^{]*)(?:, then |, and |, )\{(?:less|more|power)\}[^{]*$/;
/** Without the lever that the instructor holds: "{less}, then {pull}" is "{pull}". */
export const unheld = (how: string, power: boolean): string =>
  power ? how.replace(LEVER_FIRST, "").replace(LEVER_LAST, "") : how;

/** Where the gamepad has the instructor's keys, as `play/pad.ts` sets them. */
export const PAD_KEYS: Readonly<Record<string, string>> = {
  G: "D-pad up",
  J: "D-pad down",
  T: "D-pad left",
  Enter: "D-pad right",
};

let mouse = false;
let listening = false;
/** What is in use now. The mouse counts once it takes something of the cockpit, a key ends that. */
export function handNow(touching: boolean): Hand {
  if (!listening) {
    listening = true;
    addEventListener("keydown", (e) => e.isTrusted && (mouse = false), { capture: true });
    addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "mouse" && document.body.classList.contains("cp-uses")) mouse = true;
      },
      { capture: true },
    );
  }
  if (touching) return "touch";
  const device = deviceNow();
  if (device === "pad") return "pad";
  return mouse ? "mouse" : "keys";
}
