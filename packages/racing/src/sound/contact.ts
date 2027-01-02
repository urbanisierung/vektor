/** Where rubber and floor meet the road, finer than `tyreVoice`: a tyre that scrubs before it slides, one that stands, one with a flat side, the floor. */
import { buffer, dial, filter, gain, loop } from "./nodes";
import { onePole, peakAt, random, resonator, type Samples, seamless } from "./synth";

const RATE = 32_000;

export interface ContactState {
  /** m/s. */
  speed: number;
  /** 0..1 each: near the most grip, and a wheel that stands. */
  scrub: number;
  locked: number;
  /** How flat the flattest tyre is, and its turns a second. */
  flat: number;
  turns: number;
  /** How hard the floor lies on the ground. */
  floor: number;
  level: number;
}

/** Rubber that lets go and holds again, many times a second. */
export function scrubLoop(rate: number): Samples {
  const dice = random(51);
  const low = resonator(rate, 240, 190);
  const high = resonator(rate, 620, 420);
  const grip = onePole(rate, 45);
  return peakAt(
    seamless(rate * 2, rate, () => {
      const x = dice() * 2 - 1;
      const held = Math.min(1.6, Math.abs(grip(dice() - 0.5)) * 26);
      return (low(x) + 0.55 * high(x)) * (0.3 + held);
    }),
    0.8,
  );
}

/** A tyre that stands on the road: high, harsh, with a rattle of seventy a second. */
export function lockLoop(rate: number): Samples {
  const dice = random(53);
  const bands = [
    [1380, 70, 1],
    [2140, 110, 0.7],
    [3050, 260, 0.45],
  ].map(([hz, width, share]) => ({ band: resonator(rate, hz!, width!), share: share! }));
  const drift = onePole(rate, 9);
  let phase = 0;
  return peakAt(
    seamless(rate * 2, rate, () => {
      phase = (phase + (70 * (1 + drift(dice() - 0.5) * 12)) / rate) % 1;
      const x = (dice() * 2 - 1) * (0.35 + 0.9 * (1 - phase) ** 2);
      let y = x * 0.06;
      for (const { band, share } of bands) y += band(x) * share;
      return y;
    }),
    0.8,
  );
}

/** A flat side that comes round, `FLAT_TURNS` a second at playback speed 1. */
export const FLAT_TURNS = 12;
export function flatLoop(rate: number): Samples {
  const dice = random(57);
  const out = new Float32Array(rate);
  for (let turn = 0; turn < FLAT_TURNS; turn++) {
    const from = Math.round((turn * rate) / FLAT_TURNS);
    let phase = 0;
    for (let i = 0; i < rate / FLAT_TURNS; i++) {
      const t = i / rate;
      phase += (55 + 60 * Math.exp(-t * 90)) / rate;
      const thump = Math.sin(2 * Math.PI * phase) * Math.exp(-t * 55);
      const slap = (dice() * 2 - 1) * Math.exp(-t * 320) * 0.3;
      out[(from + i) % rate] = (thump + slap) * Math.min(1, t * 900);
    }
  }
  return peakAt(out, 0.9);
}

/** Plank and skids over stone: a grind with sharp grains in it. */
export function grindLoop(rate: number): Samples {
  const dice = random(59);
  const body = resonator(rate, 420, 500);
  const edge = resonator(rate, 2700, 1800);
  const rough = onePole(rate, 120);
  return peakAt(
    seamless(rate * 2, rate, () => {
      const x = dice() * 2 - 1;
      const grain = dice() < 0.004 ? 4 * (dice() - 0.5) : 0;
      return (body(x) + 0.6 * edge(x + grain)) * (0.5 + Math.abs(rough(dice() - 0.5)) * 14);
    }),
    0.8,
  );
}

export function contactVoice(
  ctx: BaseAudioContext,
  out: AudioNode,
): { set(state: ContactState, at: number): void } {
  const master = gain(ctx, 0, out);
  const bed = (data: Samples, to: AudioNode, tau: number) => {
    const amp = gain(ctx, 0, to);
    const source = loop(ctx, buffer(ctx, data, RATE), amp);
    return { amp: dial(amp.gain, tau), rate: dial(source.playbackRate, 0.03) };
  };
  const scrub = bed(scrubLoop(RATE), master, 0.05);
  const lock = bed(lockLoop(RATE), master, 0.02);
  const flat = bed(flatLoop(RATE), filter(ctx, "lowpass", 900, 0.7, master), 0.05);
  const grind = bed(grindLoop(RATE), master, 0.02);
  const level = dial(master.gain, 0.06);
  return {
    set(s, at) {
      level(s.level, at);
      const moving = Math.min(1, s.speed / 6);
      const fast = Math.min(1, s.speed / 80);
      scrub.amp(0.42 * s.scrub * moving * (1 - 0.7 * s.locked), at);
      scrub.rate(0.75 + 0.5 * fast, at);
      // It sinks with the speed: one hears how long it still takes.
      lock.amp(0.5 * s.locked * moving, at);
      lock.rate(0.72 + 0.45 * fast, at);
      // Slowly it knocks, fast it drones.
      flat.amp(0.55 * Math.sqrt(s.flat) * Math.min(1, s.turns / 3), at);
      flat.rate(Math.max(0.05, Math.min(4, s.turns / FLAT_TURNS)), at);
      grind.amp(0.5 * s.floor * fast, at);
      grind.rate(0.7 + 0.5 * fast, at);
    },
  };
}
