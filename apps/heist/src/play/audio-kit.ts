/** Node builders and generated buffers. Everything here allocates: not for per-frame use. */

export function filter(
  ctx: AudioContext,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

export function gain(ctx: AudioContext, value: number, to?: AudioNode): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  if (to) node.connect(to);
  return node;
}

export function loop(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  // Loops start at different places, so that equal voices do not add up.
  node.start(0, Math.random() * buffer.duration);
  return node;
}

function render(
  ctx: AudioContext,
  seconds: number,
  channels: number,
  fill: (data: Float32Array, rate: number) => void,
): AudioBuffer {
  const out = ctx.createBuffer(channels, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  for (let c = 0; c < channels; c++) fill(out.getChannelData(c), ctx.sampleRate);
  return out;
}

export const whiteNoise = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 2, 1, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });

/** One second of four propellers: detuned blade-pass tones with harmonics, and air noise. */
export const rotorLoop = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 1, 1, (d, rate) => {
    let low = 0;
    let lower = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      let v = 0;
      // Whole numbers of hertz close the loop without a click.
      for (const hz of [181, 187, 194, 202])
        for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * hz * h * t) / (h * h * 5);
      low += (Math.random() * 2 - 1 - low) * 0.35;
      lower += (low - lower) * 0.05;
      d[i] = v + (low - lower) * 0.5 * (0.8 + 0.2 * Math.sin(2 * Math.PI * 188 * t));
    }
  });

/** One second of a small electric drive: motor tone and the rattle of its wheels. */
export const motorLoop = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 1, 1, (d, rate) => {
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      low += (Math.random() * 2 - 1 - low) * 0.08;
      d[i] =
        0.25 * Math.sin(2 * Math.PI * 96 * t) +
        0.12 * Math.sin(2 * Math.PI * 288 * t) +
        0.06 * Math.sin(2 * Math.PI * 743 * t) +
        low * (1.2 + Math.sin(2 * Math.PI * 17 * t));
    }
  });

/** A server room: many small fans. */
export const fanLoop = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 2, 1, (d, rate) => {
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      low += (Math.random() * 2 - 1 - low) * 0.2;
      let v = low * 0.7;
      for (const hz of [118, 121, 236, 355, 1210]) v += Math.sin(2 * Math.PI * hz * t) * 0.045;
      d[i] = v;
    }
  });

/** Stereo tail of noise that darkens as it decays; `early`: discrete reflections in ms. */
function impulse(
  ctx: AudioContext,
  seconds: number,
  decay: number,
  bright: number,
  early: readonly number[],
): AudioBuffer {
  return render(ctx, seconds, 2, (d, rate) => {
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      low += (Math.random() * 2 - 1 - low) * (0.1 + bright * Math.exp(-2.5 * t));
      d[i] = low * Math.exp(-decay * t) * Math.min(1, t / 0.008) * 0.4;
    }
    for (let n = 0; n < early.length; n++) {
      const j = Math.floor(((early[n]! + Math.random()) / 1000) * rate);
      if (j < d.length) d[j] = (n % 2 ? -0.5 : 0.5) * Math.exp((-decay * j) / rate);
    }
  });
}

/** The atrium: stone, high, long. */
export const hallImpulse = (ctx: AudioContext): AudioBuffer =>
  impulse(ctx, 3, 2.2, 0.75, [17, 29, 41, 63, 88]);

/** A steel duct: short, with a comb of close reflections. */
export const ductImpulse = (ctx: AudioContext): AudioBuffer =>
  impulse(ctx, 0.5, 9, 0.9, [2.9, 5.8, 8.7, 11.6, 14.5, 17.4, 20.3, 23.2]);
