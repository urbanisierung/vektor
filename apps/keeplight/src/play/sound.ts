/** Everything one hears is made here: wind over the wings, the sea below, and lamps that ring as they catch. */
import { resumeSound } from "@vektor/shell";
import type { Heard } from "./round";

export interface Air {
  speed: number;
  /** Metres to the water or the ground. */
  low: number;
  /** 0..1: how hard the wings beat, and their phase. */
  beat: number;
  phase: number;
  /** Warm air, 0..1. */
  warm: number;
}

export interface Sound {
  play(what: Heard | "rise" | "done" | "tick", run?: number): void;
  update(dt: number, air: Readonly<Air>, still: boolean): void;
  volume(v: number): void;
}

/** Five notes that sound well in any order: a long run of right answers climbs them. */
const NOTES = [0, 2, 4, 7, 9];
export const pitch = (step: number): number =>
  293.66 * 2 ** ((NOTES[step % 5]! + 12 * Math.floor(step / 5)) / 12);

function build(ctx: AudioContext) {
  const { sampleRate: rate } = ctx;
  const gain = (value: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const master = gain(0.7, ctx.destination);
  const noise = ctx.createBuffer(1, rate * 4, rate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const wide = ctx.createConvolver();
  const n = Math.round(rate * 3.2);
  const answer = ctx.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) {
    const d = answer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      soft += (Math.random() * 2 - 1 - soft) * (0.5 * (1 - t) + 0.05);
      d[i] = soft * (1 - t) ** 3;
    }
  }
  wide.buffer = answer;
  wide.connect(gain(0.5, master));
  const bed = (type: BiquadFilterType, frequency: number, q: number) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const level = gain(0, master);
    source.connect(filter).connect(level);
    source.start(0, Math.random() * 3);
    return { filter, level };
  };
  const wind = bed("bandpass", 500, 0.7);
  const sea = bed("lowpass", 380, 0.3);
  // Two low voices that breathe under everything.
  const hum = gain(0, wide);
  for (const [f, detune] of [
    [73.42, -4],
    [110, 5],
    [146.83, 3],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(gain(0.3, hum));
    o.start();
  }
  const bell = (f: number, at: number, level: number, long: number): void => {
    for (const [ratio, part, decay] of [
      [1, 1, 1],
      [2.01, 0.35, 0.6],
      [3.9, 0.16, 0.3],
    ] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f * ratio;
      const g = gain(0, master);
      g.connect(wide);
      const t = ctx.currentTime + at;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * part, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, t + long * decay);
      o.connect(g);
      o.start(t);
      o.stop(t + long * decay + 0.05);
    }
  };
  const puff = (f: number, level: number, long: number, at = 0): void => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = f;
    filter.Q.value = 0.8;
    const g = gain(0, master);
    const t = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + long * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0004, t + long);
    source.connect(filter).connect(g);
    source.start(t, Math.random() * 3, long + 0.1);
  };
  return { master, wind, sea, hum, bell, puff };
}

export function createSound(): Sound {
  let ctx: AudioContext | undefined;
  let made: ReturnType<typeof build> | undefined;
  let volume = 0.7;
  let beaten = 0;
  let swell = 0;
  const start = (): void => {
    if (typeof AudioContext === "undefined") return;
    ctx ??= new AudioContext();
    if (!made) {
      made = build(ctx);
      made.master.gain.value = volume;
    }
    resumeSound(ctx);
  };
  for (const type of ["pointerup", "keydown"]) addEventListener(type, start, { capture: true });
  const to = (p: AudioParam, value: number, seconds: number): void => {
    p.setTargetAtTime(value, ctx!.currentTime, seconds);
  };
  return {
    volume(v) {
      volume = v;
      if (made) to(made.master.gain, v, 0.05);
    },
    play(what, run = 0) {
      if (!made || !volume) return;
      const { bell, puff } = made;
      switch (what) {
        case "ask":
          puff(900, 0.05, 0.4);
          return bell(pitch(2), 0, 0.03, 0.9);
        case "right": {
          // The match, then the lamp.
          puff(2600, 0.1, 0.25);
          const step = Math.min(run, 14);
          bell(pitch(step), 0.08, 0.16, 2.6);
          bell(pitch(step + 2), 0.2, 0.11, 2.6);
          if (run >= 5) bell(pitch(step + 5), 0.33, 0.07, 3);
          return;
        }
        case "almost":
          puff(2200, 0.07, 0.25);
          return bell(pitch(1), 0.08, 0.13, 2);
        case "wrong":
          puff(420, 0.14, 0.5);
          return bell(146.83, 0.04, 0.07, 1.3);
        case "learn":
          puff(1800, 0.05, 0.3);
          return bell(pitch(0), 0.06, 0.09, 1.8);
        case "ring":
          return puff(1300, 0.16, 0.6);
        case "find":
          return [0, 2, 4, 5, 7].forEach((s, i) => bell(pitch(s), i * 0.13, 0.09, 2.8));
        case "rise":
          puff(110, 0.9, 6.5);
          return puff(260, 0.4, 6);
        case "done":
          return [0, 2, 3, 5, 7, 10].forEach((s, i) => bell(pitch(s), i * 0.2, 0.1, 4));
        case "tick":
          return puff(3200, 0.04, 0.06);
      }
    },
    update(dt, air, still) {
      if (!made || !ctx) return;
      const { wind, sea, hum, puff } = made;
      swell += dt * 0.6;
      const speed = still ? 4 : air.speed;
      to(wind.level.gain, 0.012 + 0.0065 * Math.max(0, speed - 8), 0.2);
      to(wind.filter.frequency, 280 + speed * 32 + 260 * air.warm, 0.2);
      const near = Math.exp(-Math.max(0, air.low) / 26);
      to(sea.level.gain, (0.05 + 0.3 * near) * (0.75 + 0.25 * Math.sin(swell)), 0.3);
      to(hum.gain, 0.05 + 0.03 * Math.sin(swell * 0.31) + 0.05 * air.warm, 0.6);
      // One stroke of the wings for every round of their phase.
      const round = Math.floor(air.phase / (Math.PI * 2));
      if (round !== beaten) {
        beaten = round;
        if (air.beat > 0.3 && !still) puff(340, 0.16 * air.beat, 0.3);
      }
    },
  };
}
