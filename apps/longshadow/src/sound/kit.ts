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

export function oscillator(ctx: AudioContext, type: OscillatorType, hz: number): OscillatorNode {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = hz;
  return node;
}

export function loop(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.start(0, Math.random() * buffer.duration);
  return node;
}

export function whiteNoise(ctx: AudioContext): AudioBuffer {
  const out = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate);
  const data = out.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return out;
}

/** The valley answering: a long, thin tail. */
export function valleyImpulse(ctx: AudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const out = ctx.createBuffer(2, 4 * rate, rate);
  for (let c = 0; c < 2; c++) {
    const data = out.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = (Math.random() * 2 - 1) * Math.exp(-1.4 * t) * Math.min(1, t / 0.25) * 0.05;
    }
  }
  return out;
}

/** Plays a source once, up to `peak` and dying away over `seconds`, then lets go of it. */
export function shot(
  ctx: AudioContext,
  source: AudioScheduledSourceNode,
  through: AudioNode | null,
  to: AudioNode,
  peak: number,
  seconds: number,
  delay = 0,
  attack = 0.005,
): void {
  const at = ctx.currentTime + delay;
  const env = gain(ctx, 0, to);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(peak, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0005, at + Math.max(attack + 0.01, seconds));
  (through ? source.connect(through) : source).connect(env);
  source.addEventListener("ended", () => env.disconnect());
  source.start(at);
  source.stop(at + seconds + 0.02);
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
