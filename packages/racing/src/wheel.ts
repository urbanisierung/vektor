/** Steering wheels. Browsers show them as gamepads without a standard layout, each with its axes elsewhere. */

/** One axis: its number, where it rests and where it is all the way (of the wheel: all the way right). */
export interface WheelAxis {
  axis: number;
  rest: number;
  full: number;
  /** Set by teaching; until then a pedal's resting end is read off the device. */
  taught: boolean;
}

/** Plain data: save it, and give it back to `use`. */
export interface WheelMap {
  /** The share of the wheel's turn that is full lock of the car. */
  lock: number;
  steer: WheelAxis;
  throttle: WheelAxis;
  brake: WheelAxis;
}

export type WheelRole = "steer" | "throttle" | "brake";

export interface Wheel {
  /** -1..1, right positive. Written by `read`, as are the pedals, 0..1. */
  steer: number;
  throttle: number;
  brake: number;
  readonly map: WheelMap;
  /** `steer` with this share of the turn as full lock, instead of the map's. */
  turned(lock: number): number;
  /** Null: the usual layout. */
  use(map: WheelMap | null): void;
  /** Once per frame. */
  read(pad: Gamepad): void;
  /** "Turn right" or "press the pedal": resolves once an axis has gone far enough, as `read` sees it. */
  teach(role: WheelRole): Promise<WheelMap>;
  /** Ends a teaching, which then resolves with the map as it was. */
  cancel(): void;
}

const NAMES =
  /wheel|racing|driving force|\bG(25|27|29|920|923)\b|\bT(80|128|150|248|300|500)(RS|GT)?\b|\bT-?GT\b|\bTS-?PC\b|thrustmaster.*\bTX\b|fanatec|clubsport|podium|\bmoza\b|simucube|simagic/i;
/** Makers of wheels, who make other things too. */
const MAKERS = /(vendor: |^)(044f|0eb7|346e|16d0)\b/i;
const OTHERS = /joystick|gamepad|controller|hotas|stick|flight|throttle/i;
/** Logitech makes everything: only these are wheels. */
const LOGITECH =
  /046d\b.{0,12}\b(c24f|c262|c266|c267|c268|c26e|c272|c294|c295|c298|c299|c29a|c29b|ca03|ca04)\b/i;

export const isWheel = (id: string): boolean =>
  NAMES.test(id) || LOGITECH.test(id) || (MAKERS.test(id) && !OTHERS.test(id));

const usual = (): WheelMap => ({
  lock: 0.45,
  steer: { axis: 0, rest: 0, full: 1, taught: false },
  throttle: { axis: 2, rest: 1, full: -1, taught: false },
  brake: { axis: 5, rest: 1, full: -1, taught: false },
});

/** How far an axis has to go to be the one that was meant. */
const FAR = { steer: 0.2, throttle: 0.6, brake: 0.6 } as const;
const AXES = 16;
const ROLES = ["steer", "throttle", "brake"] as const;

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

export function createWheel(): Wheel {
  let map = usual();
  /**
   * What each axis said first that was not 0: before its first event a browser says 0 for all, though a pedal
   * rests at an end. NaN: nothing yet.
   */
  const first = new Float32Array(AXES).fill(NaN);
  let device = "";
  let role: WheelRole | null = null;
  let done: ((map: WheelMap) => void) | null = null;
  /** Where each axis stood when teaching began; NaN: not heard of yet. */
  const rest = new Float32Array(AXES);

  const finish = (): void => {
    role = null;
    done?.(map);
    done = null;
  };

  /** -1..1 of the device's own turn. */
  let share = 0;

  const pedal = (pad: Gamepad, of: WheelAxis): number => {
    const v = pad.axes[of.axis];
    const seen = first[of.axis];
    if (v === undefined || seen === undefined || Number.isNaN(seen)) return 0;
    let { rest: from, full: to } = of;
    // Which end is "up" differs from device to system: the first word of a resting pedal tells.
    if (!of.taught && Math.abs(seen) > 0.5) {
      from = Math.sign(seen);
      to = -from;
    }
    const down = (v - from) / (to - from);
    return down < 0.02 ? 0 : Math.min(1, down);
  };

  const learn = (pad: Gamepad, what: WheelRole): void => {
    let best = -1;
    let most = 0;
    for (let i = 0; i < Math.min(AXES, pad.axes.length); i++) {
      const v = pad.axes[i]!;
      if (Number.isNaN(rest[i]!)) {
        // A first word at an end is a resting pedal waking up, not a move.
        if (v !== 0) rest[i] = Math.abs(v) > 0.9 ? Math.sign(v) : 0;
        else continue;
      }
      const moved = Math.abs(v - rest[i]!);
      if (moved > most) {
        most = moved;
        best = i;
      }
    }
    if (most < FAR[what]) return;
    const from = rest[best]!;
    const way = Math.sign(pad.axes[best]! - from);
    // A pedal that rests at one end goes to the other; else from the middle to the end it moved to.
    const to = what !== "steer" && Math.abs(from) > 0.9 ? -Math.sign(from) : from + way;
    map = { ...map, [what]: { axis: best, rest: from, full: to, taught: true } };
    finish();
  };

  return {
    steer: 0,
    throttle: 0,
    brake: 0,
    get map() {
      return map;
    },
    turned: (lock) => clamp(share / lock),
    use(next) {
      map = next ?? usual();
    },
    read(pad) {
      if (pad.id !== device) {
        device = pad.id;
        first.fill(NaN);
      }
      for (let i = 0; i < Math.min(AXES, pad.axes.length); i++)
        if (Number.isNaN(first[i]!) && pad.axes[i] !== 0) first[i] = pad.axes[i]!;
      if (role) learn(pad, role);
      const { steer } = map;
      const turned = ((pad.axes[steer.axis] ?? 0) - steer.rest) / (steer.full - steer.rest);
      const size = Math.abs(turned);
      share = size < 0.004 ? 0 : turned;
      this.steer = clamp(share / map.lock);
      this.throttle = pedal(pad, map.throttle);
      this.brake = pedal(pad, map.brake);
    },
    teach(what) {
      finish();
      if (!ROLES.includes(what)) return Promise.resolve(map);
      role = what;
      // What was heard of already rests where it is now; the rest is noted with its first word.
      rest.fill(NaN);
      return new Promise((resolve) => (done = resolve));
    },
    cancel: finish,
  };
}
