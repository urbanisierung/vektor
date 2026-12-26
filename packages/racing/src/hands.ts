/** From keys, a gamepad or a finger to a wheel that turns like one. */
export interface Hands {
  /** -1..1, right and throttle positive. Written by `update`. */
  steer: number;
  pedal: number;
  /**
   * `steer`, `pedal`: what is asked for now, -1..1. `keys`: asked by keys, which know only all or nothing: then the
   * wheel turns gradually, the slower the faster the car goes. `speed` in m/s. `onOff`: the pedals know only all or
   * nothing (keys, pads on a screen, or `keys` if left out): then they are eased off in a corner.
   */
  update(
    steer: number,
    pedal: number,
    keys: boolean,
    speed: number,
    dt: number,
    onOff?: boolean,
  ): void;
}

const towards = (from: number, to: number, most: number): number =>
  from + Math.max(-most, Math.min(most, to - from));

export function createHands(): Hands {
  return {
    steer: 0,
    pedal: 0,
    update(steer, pedal, keys, speed, dt, onOff = keys) {
      if (keys) {
        const back = steer === 0 || Math.sign(steer) !== Math.sign(this.steer);
        // Measured with `drive` of apps/formula: a faster wheel makes people weave, and costs them seconds a lap.
        const rate = back ? 7 : 3 / (1 + speed / 40);
        this.steer = towards(this.steer, steer, rate * dt);
      } else {
        // A curve: fine around the middle, all of it at the end.
        const size = Math.abs(steer);
        this.steer = towards(this.steer, Math.sign(steer) * size ** 1.5, 9 * dt);
      }
      if (!onOff) {
        this.pedal = pedal;
        return;
      }
      // Tyres cannot brake and turn with all they have: a foot that knows only all or nothing would spin the car.
      const share = pedal < 0 ? 0.75 : 0.45;
      const want = pedal * (1 - share * this.steer * this.steer * Math.min(1, speed / 12));
      const lifts = Math.abs(want) < Math.abs(this.pedal) || want * this.pedal < 0;
      this.pedal = towards(this.pedal, want, (lifts ? 14 : 7) * dt);
    },
  };
}
