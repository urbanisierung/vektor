/** What the display says and where, free of the DOM. */
import { Phase } from "@vektor/football-wasm";
import { type Camera, lookAt, mat4, multiply, perspective } from "@vektor/engine";
import type { Device } from "../api";
import type { Action, Settings } from "../settings";

const two = (n: number): string => (n < 10 ? `0${n}` : `${n}`);
/** Seconds at which each half ends on the display. */
const ENDS = [2700, 5400, 6300, 7200];

export function clockText(seconds: number, half: number, added: number): string {
  const end = ENDS[half] ?? 7200;
  const s = Math.floor(Math.min(seconds, end));
  const text = `${two(Math.floor(s / 60))}:${two(s % 60)}`;
  if (seconds <= end) return text;
  return `${text} +${added || Math.ceil((seconds - end) / 60)}`;
}

const view = mat4();
const lens = mat4();
const both = mat4();

/** Writes CSS pixels of a world point into `out`; false behind the camera. */
export function project(
  out: Float32Array,
  camera: Pick<Camera, "fov" | "roll"> & { position: ArrayLike<number>; target: ArrayLike<number> },
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
): boolean {
  lookAt(view, camera.position as Float32Array, camera.target as Float32Array, camera.roll);
  multiply(both, perspective(lens, camera.fov, width / height, 0.1), view);
  const m = both;
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  if (w <= 0) return false;
  out[0] = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w / 2 + 0.5) * width;
  out[1] = (0.5 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w / 2) * height;
  return true;
}

export function keyName(code: string): string {
  return code
    .replace(/^(Key|Digit|Arrow|Numpad)/, "")
    .replace(/(Left|Right)$/, (end) => (code.startsWith("Arrow") ? end : ""));
}

const PAD = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "Back",
  "Start",
  "LS",
  "RS",
  "Up",
  "Down",
  "Left",
  "Right",
];
const TOUCH: Partial<Record<Action, string>> = {
  pass: "Pass",
  through: "Through",
  shoot: "Shoot",
  loft: "Lob",
};

export function buttonName(action: Action, device: Device, settings: Settings): string {
  if (device === "keys") return keyName(settings.keys[action]);
  if (device === "pad") return PAD[settings.pad[action]] ?? "?";
  return TOUCH[action] ?? "Switch";
}

/** Words for a restart that is ours to take, else null. */
export function restartHint(phase: number, device: Device, settings: Settings): string | null {
  const b = (action: Action): string => buttonName(action, device, settings);
  const aim = `aim with the ${device === "keys" ? "arrows" : "stick"}`;
  const long = device === "touch" ? b("loft") : `${b("shoot")} or ${b("loft")}`;
  switch (phase) {
    case Phase.kickOff:
      return `Kick-off: ${b("pass")} to begin`;
    case Phase.throwIn:
      return `Throw-in: ${aim}, ${b("pass")} throws`;
    case Phase.goalKick:
      return `Goal kick: ${b("pass")} short, ${long} long`;
    case Phase.corner:
      return `Corner: ${aim}, ${long} crosses, ${b("pass")} plays short`;
    case Phase.freeKick:
      return `Free kick: ${aim}, ${b("pass")} passes, ${b("shoot")} shoots`;
    case Phase.penalty:
    case Phase.shootout:
      return `Penalty: ${aim}, hold ${b("shoot")} and let go`;
    default:
      return null;
  }
}

export type Kick = "" | "in" | "miss";
/** Goals of a word of `Now.kicks`. */
export function scoredOf(word: number): number {
  let goals = 0;
  for (let bits = word >>> 8; bits; bits &= bits - 1) goals++;
  return goals;
}
/** Five dots from a word of `Now.kicks`; in sudden death the last five. */
export function kicksOf(word: number): Kick[] {
  const taken = word & 255;
  const from = Math.max(0, taken - 5);
  return Array.from({ length: 5 }, (_, i): Kick => {
    const k = from + i;
    return k >= taken ? "" : (word >> (8 + k)) & 1 ? "in" : "miss";
  });
}

/** Bits of the first match's hints. */
export const Teach = { pass: 1, shoot: 2, defend: 4, all: 7 } as const;

/** The hint whose moment it is and that was not shown yet. `lost`: we had the ball and they took it. */
export function nextTeach(
  shown: number,
  ball: "mine" | "theirs" | "loose",
  near: boolean,
  lost = false,
): number | null {
  const due =
    ball === "mine"
      ? near && shown & Teach.pass
        ? Teach.shoot
        : Teach.pass
      : lost
        ? Teach.defend
        : 0;
  return due && !(shown & due) ? due : null;
}

export function teachText(hint: number, device: Device, settings: Settings): string {
  const b = (action: Action): string => buttonName(action, device, settings);
  // "A passes" would read as a sentence about some A: the verb comes first.
  if (hint === Teach.pass)
    return device === "touch" ? "Tap Pass to find a mate" : `Press ${b("pass")} to pass to a mate`;
  if (hint === Teach.shoot) return `Near goal: hold ${b("shoot")}, let go to shoot`;
  if (device === "touch") return "Lost it: Tackle wins it back, Switch changes player";
  return `Lost it: press ${b("shoot")} to tackle, ${b("switch")} to change player`;
}
