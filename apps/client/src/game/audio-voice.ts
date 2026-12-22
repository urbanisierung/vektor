/** The continuous sound of one car: engine, turbo, tyres. */
import { filter, gain, loop, osc } from "./audio-kit";

export interface Shared {
  readonly ctx: AudioContext;
  readonly noise: AudioBuffer;
  readonly wave: PeriodicWave;
  readonly clip: Float32Array<ArrayBuffer>;
  readonly dry: AudioNode;
  readonly send: AudioNode;
}

export function panner(shared: Shared): PannerNode {
  const node = shared.ctx.createPanner();
  node.panningModel = "equalpower";
  node.distanceModel = "inverse";
  node.refDistance = 7;
  node.rolloffFactor = 1.3;
  node.connect(shared.dry);
  node.connect(shared.send);
  return node;
}

export function createVoice(shared: Shared) {
  const { ctx } = shared;
  const out = panner(shared);

  // Engine: firing tone, half order rumble and a detuned upper order into a soft clipper,
  // then a load-controlled lowpass. The LFO makes the lumpy idle.
  const level = gain(ctx, 0, out);
  const pulse = gain(ctx, 1, level);
  const tone = filter(ctx, "lowpass", 600, 1.6);
  tone.connect(pulse);
  const shaper = ctx.createWaveShaper();
  shaper.curve = shared.clip;
  shaper.connect(tone);
  const main = osc(ctx, "sawtooth", 40);
  main.setPeriodicWave(shared.wave);
  main.connect(gain(ctx, 0.6, shaper));
  const sub = osc(ctx, "square", 20);
  sub.connect(gain(ctx, 0.28, shaper));
  const high = osc(ctx, "sawtooth", 80);
  const bite = gain(ctx, 0, shaper);
  high.connect(bite);
  const lfo = osc(ctx, "sine", 10);
  const lump = gain(ctx, 0.3, pulse.gain);
  lfo.connect(lump);

  const noise = loop(ctx, shared.noise);
  const band = (type: BiquadFilterType, frequency: number, q: number) => {
    const shape = filter(ctx, type, frequency, q);
    const amount = gain(ctx, 0, out);
    noise.connect(shape);
    shape.connect(amount);
    return { shape, amount };
  };
  const turbo = band("bandpass", 3000, 2.5);
  const spray = band("highpass", 1800, 0.5);
  const screech = band("bandpass", 1100, 14);
  const whine = osc(ctx, "sawtooth", 900);
  const whineLevel = gain(ctx, 0, out);
  whine.connect(filter(ctx, "bandpass", 1900, 4)).connect(whineLevel);
  const vibrato = osc(ctx, "sine", 27);
  vibrato.connect(gain(ctx, 35, whine.frequency));

  return {
    out,
    level,
    tone,
    main,
    sub,
    high,
    bite,
    lfo,
    lump,
    turbo,
    spray,
    screech,
    whine,
    whineLevel,
    gear: 0,
    boost: 1,
    speed: 0,
    accel: 0,
    throttle: 0,
    shiftUntil: 0,
    boostUntil: 0,
    live: false,
  };
}

export type Voice = ReturnType<typeof createVoice>;
