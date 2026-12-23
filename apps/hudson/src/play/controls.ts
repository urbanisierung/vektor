import type { Devices } from "@vektor/engine";
import { Button, type Stick, toControls } from "@vektor/hudson-wasm";
import type { Controls } from "@vektor/shell";

/** How fast a key moves the stick, per second. */
const HAND = 3.5;

/** Arrows or WASD: stick. Q and E: pedals. Shift and Ctrl: throttle. F and R: flaps. Space: brakes. Gamepad too. */
export function createControls(devices: Devices) {
  const { keys } = devices;
  const stick: Stick = { roll: 0, pitch: 0, rudder: 0, throttle: 0.65 };
  const down = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const toward = (now: number, wanted: number, step: number): number =>
    now + Math.max(-step, Math.min(step, wanted - now));
  let last = performance.now();
  return {
    read(out: Controls): void {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const pad = devices.gamepad();
      const axis = (i: number): number => {
        const v = pad?.axes[i] ?? 0;
        return Math.abs(v) < 0.1 ? 0 : v * Math.abs(v);
      };
      const roll = down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA");
      const pitch = down("ArrowDown", "KeyS") - down("ArrowUp", "KeyW");
      const rudder = down("KeyE") - down("KeyQ");
      stick.roll = axis(0) || toward(stick.roll, roll * 0.7, HAND * dt);
      stick.pitch = axis(1) || toward(stick.pitch, pitch * 0.55, HAND * dt);
      stick.rudder = axis(2) || toward(stick.rudder, rudder * 0.7, HAND * dt);
      const more = down("ShiftLeft", "ShiftRight") + (pad?.buttons[7]?.value ?? 0);
      const less = down("ControlLeft", "ControlRight") + (pad?.buttons[6]?.value ?? 0);
      stick.throttle = Math.max(0, Math.min(1, stick.throttle + (more - less) * 0.5 * dt));
      toControls(stick, out);
      out.buttons =
        (down("Space") && Button.brakes) |
        (down("KeyF") && Button.flapsDown) |
        (down("KeyR") && Button.flapsUp);
    },
  };
}
