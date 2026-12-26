/** What the four tyres of one car say: rolling, sliding, locking, kerb, grass and gravel. */
import { buffer, dial, filter, gain, loop } from "./nodes";
import { gravelLoop, kerbLoop, KERB_RIBS, random, seamless, squealLoop } from "./synth";

const RATE = 32_000;

export interface TyreSheet {
  /** Pitch of a sliding tyre against the usual one. */
  squeal: number;
  /** Metres from one rib of a kerb to the next. */
  rib: number;
}
export const SLICKS: TyreSheet = { squeal: 1, rib: 1.2 };

export interface TyreState {
  /** m/s. */
  speed: number;
  /** The hardest worked wheel, 1 at the most grip. */
  slip: number;
  /** 0..1: a wheel stands while the car goes. */
  locked: number;
  /** Share of the wheels on each. */
  kerb: number;
  grass: number;
  gravel: number;
  level: number;
}

export function tyreVoice(
  ctx: BaseAudioContext,
  out: AudioNode,
  sheet: TyreSheet = SLICKS,
): { set(state: TyreState, at: number): void } {
  const master = gain(ctx, 1, out);
  const dice = random(5);
  const noise = buffer(
    ctx,
    seamless(RATE * 2, RATE, () => dice() * 2 - 1),
    RATE,
  );
  const bed = (of: AudioBuffer, to: AudioNode) => {
    const amp = gain(ctx, 0, to);
    const source = loop(ctx, of, amp);
    return { amp: dial(amp.gain, 0.05), rate: dial(source.playbackRate, 0.05) };
  };
  const roar = filter(ctx, "lowpass", 600, 0.7, master);
  const grassShape = filter(ctx, "bandpass", 420, 0.6, master);
  const squeal = buffer(ctx, squealLoop(RATE), RATE);
  const roll = bed(noise, roar);
  const slide = bed(squeal, master);
  const lock = bed(squeal, filter(ctx, "highpass", 900, 0.7, master));
  const kerb = bed(buffer(ctx, kerbLoop(RATE), RATE), master);
  const gravel = bed(buffer(ctx, gravelLoop(RATE), RATE), master);
  const grass = bed(noise, grassShape);
  const hz = dial(roar.frequency, 0.1);
  const level = dial(master.gain, 0.08);
  return {
    set(s, at) {
      level(s.level, at);
      const fast = Math.min(1, s.speed / 80);
      const moving = Math.min(1, s.speed / 6);
      roll.amp(0.22 * fast, at);
      hz(250 + 1400 * fast, at);
      // Sings from just below the most grip, at full voice well beyond.
      const over = Math.max(0, Math.min(1, (s.slip - 0.85) / 0.9));
      const loose = Math.min(1, s.grass + s.gravel);
      slide.amp(0.45 * over * moving * (1 - loose), at);
      slide.rate(sheet.squeal * (0.85 + 0.3 * fast + 0.1 * over), at);
      lock.amp(0.55 * s.locked * moving * (1 - loose), at);
      lock.rate(sheet.squeal * 1.45, at);
      kerb.amp(0.7 * Math.min(1, s.kerb * 2) * moving, at);
      kerb.rate(Math.max(0.05, s.speed / sheet.rib / KERB_RIBS), at);
      gravel.amp(0.9 * s.gravel * moving, at);
      gravel.rate(0.6 + 0.7 * fast, at);
      grass.amp(0.6 * s.grass * moving, at);
    },
  };
}
