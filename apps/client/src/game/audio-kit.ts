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

export function gain(ctx: AudioContext, value: number, to?: AudioNode | AudioParam): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  if (to) node.connect(to as AudioNode);
  return node;
}

export function osc(ctx: AudioContext, type: OscillatorType, frequency: number): OscillatorNode {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = frequency;
  node.start();
  return node;
}

export function loop(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.start();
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

/** Sparse droplets, each a short decaying ping: rain on concrete and metal. */
export const droplets = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 3, 2, (d, rate) => {
    for (let n = 0; n < 420; n++) {
      const at = Math.floor(Math.random() * d.length);
      const step = (2 * Math.PI * (900 + Math.random() * 4200)) / rate;
      const level = Math.random() ** 3;
      const len = Math.floor(rate * 0.012);
      for (let i = 0; i < len; i++) {
        const j = (at + i) % d.length;
        d[j] = (d[j] ?? 0) + Math.sin(i * step) * level * Math.exp((-6 * i) / len);
      }
    }
  });

/** Concrete hall: a few hard early reflections, then a tail that darkens as it decays. */
export const garageImpulse = (ctx: AudioContext): AudioBuffer =>
  render(ctx, 2.4, 2, (d, rate) => {
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      low += (Math.random() * 2 - 1 - low) * (0.15 + 0.75 * Math.exp(-3 * t));
      d[i] = low * Math.exp(-3.2 * t) * Math.min(1, t / 0.012) * 0.5;
    }
    for (const ms of [11, 19, 31, 43, 67]) {
      const j = Math.floor(((ms + Math.random() * 4) / 1000) * rate);
      if (j < d.length) d[j] = (Math.random() < 0.5 ? -1 : 1) * (0.6 - ms / 160);
    }
  });

export function softClip(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(257);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.2);
  return curve;
}
