/** What the car does, in the hands: the motors of a controller. */

/** 0..1 each. `hit` and `shift` are moments: given once, they die away by themselves. */
export interface Feeling {
  kerb: number;
  /** Tyres sliding, or spinning under power. */
  slip: number;
  lock: number;
  rough: number;
  hit: number;
  shift: number;
  /** The floor on the road. */
  floor?: number;
  /** m/s, for how fast a kerb drums. */
  speed?: number;
  /** How flat a tyre is on one side, 0..1, and its turns a second. */
  flat?: number;
  turns?: number;
  /** What the front tyres pull at the steering, a share of their most: a hum that goes when they slide. */
  front?: number;
}

export interface Rumble {
  /** Once per frame. `strength` 0..1. */
  update(dt: number, pad: Gamepad | null, feel: Readonly<Feeling>, strength: number): void;
}

/** Seconds between effects, and how long each runs: longer, so that there is no gap. */
const EVERY = 0.08;
const LASTS = 120;

interface Actuator {
  effects?: readonly string[];
  playEffect?(type: string, params: object): Promise<unknown>;
  reset?(): Promise<unknown>;
}

const quiet = (): void => {};

export function createRumble(): Rumble {
  const dual = { startDelay: 0, duration: LASTS, strongMagnitude: 0, weakMagnitude: 0 };
  const four = { ...dual, leftTrigger: 0, rightTrigger: 0 };
  let since = EVERY;
  let beat = 0;
  let turn = 0;
  let hit = 0;
  let shift = 0;
  let playing: Actuator | null = null;

  const send = (actuator: Actuator, type: string, params: object): void => {
    // A browser may not know the effect, or refuse it while the page is hidden.
    try {
      actuator.playEffect!(type, params).catch(quiet);
    } catch {
      // nothing to feel then
    }
  };

  return {
    update(dt, pad, feel, strength) {
      const kick = feel.hit > hit || feel.shift > shift;
      hit = Math.max(hit * Math.exp(-dt * 12), feel.hit);
      shift = Math.max(shift * Math.exp(-dt * 25), feel.shift);
      if (hit < 0.03) hit = 0;
      if (shift < 0.1) shift = 0;
      // Not faster than 6 a second: the effects are too long apart to show more.
      beat = (beat + dt * Math.min(6, 3 + (feel.speed ?? 30) / 20)) % 1;
      // A knock a turn; faster than a hand can count it is a drone.
      turn = (turn + dt * Math.min(5, feel.turns ?? 0)) % 1;
      since += dt;
      const actuator = (pad as { vibrationActuator?: Actuator } | null)?.vibrationActuator;
      if (!actuator?.playEffect) {
        playing = null;
        return;
      }
      const triggers = actuator.effects?.includes("trigger-rumble") === true;
      const k = Math.max(0, Math.min(1, strength));
      // With motors in the triggers the grip is felt there, under the finger that can help it.
      const grip = Math.max(feel.slip * 0.45, feel.lock * 0.6);
      const kerb = feel.kerb * (beat < 0.5 ? 0.7 : 0.15);
      const flat = Math.sqrt(feel.flat ?? 0) * (turn < 0.4 ? 0.55 : 0.05);
      const pull = Math.max(0, (feel.front ?? 0) - 0.25) * 0.16;
      const strong =
        k *
        Math.min(
          1,
          Math.max(kerb, (feel.floor ?? 0) * 0.6, feel.rough * 0.5, hit, shift * 0.2, flat),
        );
      const weak =
        k *
        Math.min(1, Math.max(triggers ? 0 : grip, feel.rough * 0.4, hit * 0.6, shift * 0.45, pull));
      const left = triggers ? k * feel.lock * 0.7 : 0;
      const right = triggers ? k * feel.slip * 0.5 : 0;
      if (strong < 0.01 && weak < 0.01 && left < 0.01 && right < 0.01) {
        if (playing) playing.reset?.().catch(quiet);
        playing = null;
        since = EVERY;
        return;
      }
      if (since < EVERY && !kick) return;
      since = 0;
      playing = actuator;
      const params = triggers ? four : dual;
      params.strongMagnitude = strong;
      params.weakMagnitude = weak;
      if (triggers) {
        four.leftTrigger = left;
        four.rightTrigger = right;
      }
      send(actuator, triggers ? "trigger-rumble" : "dual-rumble", params);
    },
  };
}
