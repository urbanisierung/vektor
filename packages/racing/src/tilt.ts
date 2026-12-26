/** Steering by leaning the phone. */

const RAD = Math.PI / 180;

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * `deviceorientation` angles as degrees along the screen, turned by `angle`: right edge down is
 * roll, top edge towards the face is pitch. Worked out from where down is, so nothing wraps.
 */
export function lean(beta: number, gamma: number, angle: number) {
  const b = beta * RAD;
  const g = gamma * RAD;
  const x = Math.cos(b) * Math.sin(g);
  const y = -Math.sin(b);
  const z = -Math.cos(b) * Math.cos(g);
  const c = Math.cos(angle * RAD);
  const s = Math.sin(angle * RAD);
  return {
    roll: Math.asin(clamp(c * x - s * y)) / RAD,
    pitch: Math.atan2(-(s * x + c * y), -z) / RAD,
  };
}

/** Steering from a roll in degrees: nothing for `still`, all at `full`, and fine between. */
export function tiltSteer(roll: number, full = 28, still = 1.5): number {
  const size = Math.abs(roll);
  if (size <= still) return 0;
  return Math.sign(roll) * Math.min(1, (size - still) / (full - still)) ** 1.4;
}

type Orientation = { requestPermission?: () => Promise<string> };

/** iOS gives the tilt only after this was called in a tap. */
export async function askTilt(): Promise<boolean> {
  const orientation = (globalThis as { DeviceOrientationEvent?: Orientation })
    .DeviceOrientationEvent;
  if (!orientation) return false;
  if (!orientation.requestPermission) return true;
  try {
    return (await orientation.requestPermission()) === "granted";
  } catch {
    return false;
  }
}
