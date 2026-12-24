/** Mouse look: raw pointer movement while the pointer is locked to the canvas. */
export interface Look {
  /** Radians. Written by the mouse; games may turn them too (gamepad, respawn). */
  yaw: number;
  /** Radians, up is positive, kept within `limit`. */
  pitch: number;
  /** Radians per pixel of movement. */
  sensitivity: number;
  /** Mouse up looks down. */
  invert: boolean;
  readonly locked: boolean;
  /** Mouse buttons that are down while locked, as in `MouseEvent.buttons`. */
  readonly buttons: number;
  /** Call it from a click or key press; browsers refuse otherwise. */
  lock(): void;
  unlock(): void;
}

export function createLook(
  canvas: HTMLElement,
  onChange: (locked: boolean) => void = () => {},
  limit = 1.54,
): Look {
  let buttons = 0;
  const locked = (): boolean => document.pointerLockElement === canvas;
  const look: Look = {
    yaw: 0,
    pitch: 0,
    sensitivity: 0.0022,
    invert: false,
    get locked() {
      return locked();
    },
    get buttons() {
      return buttons;
    },
    lock() {
      // iPhones have no pointer to lock.
      if (!canvas.requestPointerLock) return;
      // Without acceleration where the browser can; older ones reject the option.
      const plain = (): Promise<void> => Promise.resolve(canvas.requestPointerLock());
      Promise.resolve(canvas.requestPointerLock({ unadjustedMovement: true }))
        .catch(plain)
        .catch(() => {});
    },
    unlock: () => document.exitPointerLock?.(),
  };
  document.addEventListener("mousemove", (e) => {
    if (!locked()) return;
    look.yaw -= e.movementX * look.sensitivity;
    const up = e.movementY * (look.invert ? look.sensitivity : -look.sensitivity);
    look.pitch = Math.max(-limit, Math.min(limit, look.pitch + up));
  });
  const press = (e: MouseEvent): void => {
    buttons = locked() ? e.buttons : 0;
  };
  document.addEventListener("mousedown", press);
  document.addEventListener("mouseup", press);
  document.addEventListener("pointerlockchange", () => {
    buttons = 0;
    onChange(locked());
  });
  return look;
}
