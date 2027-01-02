/** How the hands like it, kept in the browser. The settings menu shows and saves these. */
import type { WheelAxis, WheelMap } from "@vektor/racing";

export interface FeelPrefs {
  /** On a touch screen. */
  steerBy: "thumb" | "tilt";
  /** On a touch screen: the throttle is on by itself unless braking. */
  autoThrottle: boolean;
  /** 0.5..1.5, for stick, thumb and tilt. A wheel has its `lock` instead. */
  sensitivity: number;
  /** 0..1. */
  rumble: number;
  /** 0..1, for the cameras. */
  shake: number;
  /** 0..1: how much things that rush by smear at the edges of the picture. */
  blur: number;
  /** 0.1..1: the share of a steering wheel's turn that is all that the car's has; 1 is one to one. */
  turn: number;
  /** As taught; null: the usual layout. */
  wheel: WheelMap | null;
}

const usual = (): FeelPrefs => ({
  steerBy: "thumb",
  autoThrottle: true,
  sensitivity: 1,
  rumble: 1,
  shake: 1,
  blur: 1,
  turn: 0.45,
  wheel: null,
});

/** One object for the whole page: change it, then `savePrefs`. */
export const prefs: FeelPrefs = usual();

const KEY = "purple.feel";

const within = (v: unknown, min: number, max: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : or;

const axis = (v: unknown): v is WheelAxis => {
  const a = v as Partial<WheelAxis> | null | undefined;
  return (
    Number.isInteger(a?.axis) &&
    Number.isFinite(a?.rest) &&
    Number.isFinite(a?.full) &&
    a?.rest !== a?.full &&
    typeof a?.taught === "boolean"
  );
};

const wheel = (v: unknown): WheelMap | null => {
  const map = v as Partial<WheelMap> | null | undefined;
  if (!map || !axis(map.steer) || !axis(map.throttle) || !axis(map.brake)) return null;
  const { steer, throttle, brake } = map;
  return { lock: within(map.lock, 0.1, 1, 0.45), steer, throttle, brake };
};

export function loadPrefs(): void {
  let saved: Partial<Record<keyof FeelPrefs, unknown>> = {};
  try {
    saved = (JSON.parse(globalThis.localStorage.getItem(KEY) ?? "{}") ?? {}) as typeof saved;
  } catch {
    // no storage, or not ours
  }
  const d = usual();
  Object.assign(prefs, {
    steerBy: saved.steerBy === "tilt" ? "tilt" : d.steerBy,
    autoThrottle: typeof saved.autoThrottle === "boolean" ? saved.autoThrottle : d.autoThrottle,
    sensitivity: within(saved.sensitivity, 0.5, 1.5, d.sensitivity),
    rumble: within(saved.rumble, 0, 1, d.rumble),
    shake: within(saved.shake, 0, 1, d.shake),
    blur: within(saved.blur, 0, 1, d.blur),
    turn: within(saved.turn, 0.1, 1, d.turn),
    wheel: wheel(saved.wheel),
  } satisfies FeelPrefs);
}

export function savePrefs(): void {
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // private mode: the choice holds until the page goes
  }
}
