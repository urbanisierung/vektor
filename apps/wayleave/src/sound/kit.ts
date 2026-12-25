/** Web Audio node builders and generated buffers. Everything here allocates: not for per-frame use. */

export function gain(ctx: AudioContext, value: number, to?: AudioNode): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  if (to) node.connect(to);
  return node;
}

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

/** A running oscillator. */
export function oscillator(
  ctx: AudioContext,
  type: OscillatorType,
  hz: number,
  to: AudioNode,
): OscillatorNode {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = hz;
  node.connect(to);
  node.start();
  return node;
}

export function loop(ctx: AudioContext, buffer: AudioBuffer, to: AudioNode): void {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.connect(to);
  node.start(0, Math.random() * buffer.duration);
}

export function whiteNoise(ctx: AudioContext): AudioBuffer {
  const out = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate);
  const data = out.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return out;
}

/** Short clicks, a few hundred a second. */
export function rainDrops(ctx: AudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const out = ctx.createBuffer(1, 3 * rate, rate);
  const data = out.getChannelData(0);
  for (let drop = 0; drop < 1200; drop++) {
    const at = Math.floor(Math.random() * (data.length - 200));
    const loud = Math.random() ** 2;
    for (let i = 0; i < 200; i++)
      data[at + i] = data[at + i]! * 0.5 + (Math.random() * 2 - 1) * loud * Math.exp(-i / 40);
  }
  return out;
}

/** A parameter that is only scheduled anew when its target moves. */
export function dial(param: AudioParam, tau = 0.1) {
  let last = Number.NaN;
  return (value: number, at: number): void => {
    if (Math.abs(value - last) <= 0.002 * (1 + Math.abs(value))) return;
    last = value;
    param.setTargetAtTime(value, at, tau);
  };
}
