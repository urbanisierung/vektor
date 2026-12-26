/** From keys, a gamepad or a finger to a wheel that turns like one. */
export interface Hands {
  /** -1..1, right and throttle positive. Written by `update`. */
  steer: number;
  pedal: number;
  /**
   * `steer`, `pedal`: what is asked for now, -1..1. `keys`: asked by keys, which know only all or nothing: then the
   * wheel turns gradually, the slower the faster the car goes. `speed` in m/s.
   */
  update(steer: number, pedal: number, keys: boolean, speed: number, dt: number): void;
}

const towards = (from: number, to: number, most: number): number =>
  from + Math.max(-most, Math.min(most, to - from));

export function createHands(): Hands {
  return {
    steer: 0,
    pedal: 0,
    update(steer, pedal, keys, speed, dt) {
      if (!keys) {
        // A curve: fine around the middle, all of it at the end.
        const size = Math.abs(steer);
        this.steer = towards(this.steer, Math.sign(steer) * size ** 1.5, 9 * dt);
        this.pedal = pedal;
        return;
      }
      const fast = Math.min(1, speed / 70);
      const back = steer === 0 || Math.sign(steer) !== Math.sign(this.steer);
      const rate = back ? 7 - 2 * fast : 3.6 - 1.7 * fast;
      this.steer = towards(this.steer, steer, rate * dt);
      const lifts = Math.abs(pedal) < Math.abs(this.pedal) || pedal * this.pedal < 0;
      this.pedal = towards(this.pedal, pedal, (lifts ? 14 : 7) * dt);
    },
  };
}
