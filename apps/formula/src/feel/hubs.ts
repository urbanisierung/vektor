/** What the wheels do to the car, for the cameras: how fast each hub comes up. */
import { Car, CAR_STRIDE } from "@vektor/formula-wasm";

/** m/s: faster is a landing, or a car that was put somewhere else. */
const MOST = 1.6;

export interface Hubs {
  /** m/s up against the body, front left to rear right. Written by `update`. */
  readonly speed: Float32Array;
  /** `live`: the sim says it. A tape has only how far the springs are in. */
  update(floats: Float32Array, car: number, dt: number, live: boolean): void;
}

export function createHubs(): Hubs {
  const speed = new Float32Array(4);
  const before = new Float32Array(4);
  let followed = -1;
  return {
    speed,
    update(floats, car, dt, live) {
      const o = car * CAR_STRIDE + Car.press;
      for (let w = 0; w < 4; w++) {
        const press = floats[o + w]!;
        const moved = dt > 0 && car === followed ? (press - before[w]!) / dt : 0;
        const v = live ? floats[car * CAR_STRIDE + Car.bump + w]! : moved;
        speed[w] = Math.abs(v) < 4 * MOST ? Math.max(-MOST, Math.min(MOST, v)) : 0;
        before[w] = press;
      }
      followed = car;
    },
  };
}
