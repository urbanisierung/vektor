/** What the car hears of itself: from a wall on either side, and under a roof. */
import { dial, filter, gain } from "./nodes";

export interface EchoState {
  /** Metres to the wall on each side; Infinity for none. */
  left: number;
  right: number;
  /** 0 open sky .. 1 in a tunnel. */
  roof: number;
}

/** m/s of sound, and metres from which a wall says nothing any more. */
const SOUND = 343;
export const REACH = 22;

/** How loud a wall answers: all of it close by, nothing from `REACH` on. */
export function answer(metres: number): number {
  const near = Math.max(0, 1 - metres / REACH);
  return near * near;
}

/** Seconds to a wall and back. */
const wayBack = (metres: number): number => Math.max(0.004, (2 * metres) / SOUND);

/** Listens to `from`; nothing of it may lead back there. */
export function wallEcho(
  ctx: BaseAudioContext,
  from: AudioNode,
  out: AudioNode,
): { set(state: EchoState, at: number): void } {
  const wall = (pan: number) => {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(out);
    const amp = gain(ctx, 0, panner);
    // Concrete and steel give back what is hard in a sound.
    const hard = filter(ctx, "highpass", 380, 0.5, amp);
    const delay = ctx.createDelay(0.2);
    delay.connect(hard);
    from.connect(delay);
    return { amp: dial(amp.gain, 0.05), time: dial(delay.delayTime, 0.12) };
  };
  const left = wall(-0.8);
  const right = wall(0.8);

  // Four ways through a tunnel, none a multiple of another, that feed themselves.
  const send = ctx.createGain();
  send.gain.value = 0;
  from.connect(send);
  const backs = [0.0313, 0.0437, 0.0571, 0.0719].map((seconds, i) => {
    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = seconds;
    const dull = filter(ctx, "lowpass", 3600, 0.5, delay);
    const back = gain(ctx, 0, dull);
    delay.connect(back);
    const panner = ctx.createStereoPanner();
    panner.pan.value = i % 2 ? 0.6 : -0.6;
    delay.connect(panner).connect(out);
    send.connect(delay);
    return dial(back.gain, 0.08);
  });
  const into = dial(send.gain, 0.08);

  return {
    set(s, at) {
      left.amp(0.5 * answer(s.left), at);
      if (s.left < REACH) left.time(wayBack(s.left), at);
      right.amp(0.5 * answer(s.right), at);
      if (s.right < REACH) right.time(wayBack(s.right), at);
      into(0.5 * s.roof, at);
      for (let i = 0; i < backs.length; i++) backs[i]!(0.72 * s.roof, at);
    },
  };
}
