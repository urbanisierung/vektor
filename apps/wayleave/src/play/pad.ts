/** The gamepad, read once a frame. Standard mapping only. */

export interface PadState {
  /** True from the first input until `idle`. */
  active: boolean;
  /** -1..1, right and down on the stick are positive. */
  panX: number;
  panY: number;
  turn: number;
  tilt: number;
  /** -1..1, negative comes nearer. */
  zoom: number;
  use: boolean;
  useStarted: boolean;
  useEnded: boolean;
  /** These are true for the one poll in which the button went down. */
  back: boolean;
  undo: boolean;
  next: boolean;
  previous: boolean;
  pause: boolean;
  faster: boolean;
}

const DEAD = 0.15;
const Button = {
  use: 0,
  back: 1,
  undo: 2,
  faster: 3,
  previous: 4,
  next: 5,
  farther: 6,
  nearer: 7,
  pause: 9,
} as const;

export function createPad(source: () => readonly (Gamepad | null)[]) {
  const state: PadState = {
    active: false,
    panX: 0,
    panY: 0,
    turn: 0,
    tilt: 0,
    zoom: 0,
    use: false,
    useStarted: false,
    useEnded: false,
    back: false,
    undo: false,
    next: false,
    previous: false,
    pause: false,
    faster: false,
  };
  const held = Array.from({ length: 10 }, () => false);
  let pad: Gamepad | null = null;
  // What `stick` found last: kept here so that nothing is made anew.
  let x = 0;
  let y = 0;

  /** A round dead zone, then the square of the rest, in the stick's direction. */
  const stick = (axis: number): void => {
    const [rawX, rawY] = [pad?.axes[axis] ?? 0, pad?.axes[axis + 1] ?? 0];
    const length = Math.hypot(rawX, rawY);
    const rest = Math.min(1, (length - DEAD) / (1 - DEAD));
    const scale = length > DEAD ? (rest * rest) / length : 0;
    x = rawX * scale + 0; // no -0
    y = rawY * scale + 0;
  };
  const value = (button: number): number => pad?.buttons[button]?.value ?? 0;
  const down = (button: number): boolean => pad?.buttons[button]?.pressed ?? false;
  /** Whether the button went down since the last poll. */
  const pressed = (button: number): boolean => {
    const now = down(button);
    const edge = now && !held[button];
    held[button] = now;
    if (now) state.active = true;
    return edge;
  };

  return {
    /** The same object each time. All values are rates or buttons, so the time passed is not needed. */
    poll(_dt: number): PadState {
      pad = null;
      const pads = source();
      for (let i = 0; i < pads.length && !pad; i++) {
        if (pads[i]?.mapping === "standard") pad = pads[i]!;
      }
      stick(0);
      state.panX = x;
      state.panY = y;
      stick(2);
      state.turn = x;
      state.tilt = y;
      state.zoom = value(Button.farther) - value(Button.nearer);
      if (state.panX || state.panY || state.turn || state.tilt || Math.abs(state.zoom) > 0.05) {
        state.active = true;
      }
      state.useStarted = pressed(Button.use);
      state.useEnded = state.use && !down(Button.use);
      state.use = down(Button.use);
      state.back = pressed(Button.back);
      state.undo = pressed(Button.undo);
      state.faster = pressed(Button.faster);
      state.previous = pressed(Button.previous);
      state.next = pressed(Button.next);
      state.pause = pressed(Button.pause);
      return state;
    },
    /** Another input took over: asleep until the pad is touched again. */
    idle(): void {
      state.active = false;
    },
  };
}
