/** Small movements of a camera: the air at speed, what the wheels run over, blows. */
export interface Shake {
  /** Metres to the right and up, radians about the view and down. */
  x: number;
  y: number;
  roll: number;
  pitch: number;
  /** `air` and `rough` 0..1; `hit` 0..1 in the frame of a blow; `strength` scales all, 0 is still. */
  update(dt: number, air: number, rough: number, hit: number, strength: number): void;
}

const at = (n: number): number => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};
/** Smooth noise over time, -1..1; `lane` tells one from the other. */
const wave = (t: number, lane: number): number => {
  const i = Math.floor(t);
  const f = t - i;
  const from = at(i + lane * 57);
  return from + (at(i + 1 + lane * 57) - from) * f * f * (3 - 2 * f);
};

export function createShake(): Shake {
  let time = 0;
  let blow = 0;
  let ground = 0;
  return {
    x: 0,
    y: 0,
    roll: 0,
    pitch: 0,
    update(dt, air, rough, hit, strength) {
      // Starts anew before the numbers get coarse.
      time = (time + dt) % 3600;
      blow = Math.max(blow * Math.exp(-5 * dt), hit);
      // It comes at once and goes with the springs.
      ground = Math.max(ground * Math.exp(-9 * dt), rough);
      // Finer than 1/60 s a picture cannot show: 13 a second at most.
      const [slow, fast] = [time * 5, time * 13];
      const breeze = air ** 3 * 0.35;
      const size = strength * (breeze + ground);
      const big = strength * blow * blow;
      this.x = 0.012 * size * wave(fast, 1) + 0.09 * big * wave(fast, 5);
      this.y = 0.02 * size * wave(fast, 2) + 0.12 * big * wave(fast, 6);
      this.roll =
        strength * (0.004 * air ** 2 * wave(slow, 3) + 0.007 * ground * wave(fast, 7)) +
        0.05 * big * wave(fast, 8);
      this.pitch = 0.0035 * size * wave(fast, 4) + 0.03 * big * wave(fast, 9);
    },
  };
}
