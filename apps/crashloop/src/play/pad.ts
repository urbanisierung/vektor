/** A gamepad: its buttons as edges, its right stick as the look. Walking is in `walk/controls`. */
import type { Look } from "@vektor/shell";
import type { Settings } from "../settings";

const DEADZONE = 0.15;
/** Radians per second at full stick. */
const YAW = 3;
const PITCH = 2;
const LIMIT = 1.54;

/** Standard layout: index of the button for each action. */
const BUTTONS = [
  [0, "use"],
  [1, "back"],
  [2, "phone"],
  [3, "book"],
  [4, "hint"],
  [5, "map"],
  [9, "pause"],
] as const;
export type PadAction = (typeof BUTTONS)[number][1];

export interface Pad {
  /** The first connected gamepad, polled now. */
  read(): Gamepad | null;
  /** What was pressed since the last call. The array is reused. */
  pressed(): PadAction[];
}

/** Zero near the centre, rescaled so the travel stays continuous up to 1. */
export function deadzone(value: number): number {
  const size = Math.abs(value);
  return size <= DEADZONE ? 0 : Math.sign(value) * Math.min(1, (size - DEADZONE) / (1 - DEADZONE));
}

/** Once per frame. Squared, so that small movements aim finely. */
export function turnLook(
  look: Pick<Look, "yaw" | "pitch">,
  pad: Pick<Gamepad, "axes">,
  dt: number,
  settings: Pick<Settings, "sensitivity" | "invertY">,
): void {
  const x = deadzone(pad.axes[2] ?? 0);
  const y = deadzone(pad.axes[3] ?? 0);
  const speed = settings.sensitivity * dt;
  look.yaw -= x * Math.abs(x) * YAW * speed;
  const up = y * Math.abs(y) * PITCH * speed * (settings.invertY ? 1 : -1);
  look.pitch = Math.max(-LIMIT, Math.min(LIMIT, look.pitch + up));
}

export function createPad(
  gamepads: () => readonly (Gamepad | null)[] = () => navigator.getGamepads?.() ?? [],
): Pad {
  const edges: PadAction[] = [];
  let before = 0;
  const read = (): Gamepad | null => {
    const all = gamepads();
    for (let i = 0; i < all.length; i++) if (all[i]) return all[i]!;
    return null;
  };
  return {
    read,
    pressed() {
      edges.length = 0;
      const pad = read();
      let now = 0;
      for (let i = 0; i < BUTTONS.length; i++) {
        const [button, action] = BUTTONS[i]!;
        if (!pad?.buttons[button]?.pressed) continue;
        now |= 1 << button;
        if (!(before & (1 << button))) edges.push(action);
      }
      before = now;
      return edges;
    },
  };
}
