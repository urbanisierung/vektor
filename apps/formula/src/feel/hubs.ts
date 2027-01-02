/** What the wheels do to the car, for the cameras: how fast each hub comes up. */
import { Car, CAR_STRIDE } from "@vektor/formula-wasm";

/** m/s: faster is a landing, or a car that was put somewhere else. */
const MOST = 1.6;

export interface Hubs {
  /** m/s up against the body, front left to rear right. Written by `update`. */
  readonly speed: Float32Array;
  update(floats: Float32Array, car: number, dt: number): void;
}

export function createHubs(): Hubs {
  const speed = new Float32Array(4);
  const before = new Float32Array(4);
  let followed = -1;
  return {
    speed,
    update(floats, car, dt) {
      const o = car * CAR_STRIDE + Car.press;
      for (let w = 0; w < 4; w++) {
        const press = floats[o + w]!;
        const v = dt > 0 && car === followed ? (press - before[w]!) / dt : 0;
        speed[w] = Math.abs(v) < 2 * MOST ? Math.max(-MOST, Math.min(MOST, v)) : 0;
        before[w] = press;
      }
      followed = car;
    },
  };
}
