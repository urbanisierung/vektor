/** Web Audio building. Works on any `BaseAudioContext`, live or offline, at the times it is given. */
import type { Samples } from "./synth";

export function gain(ctx: BaseAudioContext, value: number, to: AudioNode): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  node.connect(to);
  return node;
}

export function filter(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  hz: number,
  q: number,
  to: AudioNode,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = q;
  node.connect(to);
  return node;
}

export function buffer(ctx: BaseAudioContext, data: Samples, rate: number): AudioBuffer {
  const out = ctx.createBuffer(1, data.length, rate);
  out.copyToChannel(data, 0);
  return out;
}

/** A running loop, started somewhere within so that equal ones do not sound as one. */
export function loop(ctx: BaseAudioContext, of: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  node.buffer = of;
  node.loop = true;
  node.connect(to);
  node.start(0, Math.random() * of.duration);
  return node;
}

/** A parameter that is only scheduled anew when its target moves. */
export function dial(param: AudioParam, tau: number) {
  let last = Number.NaN;
  return (value: number, at: number): void => {
    if (Math.abs(value - last) <= 0.003 * (0.3 + Math.abs(value))) return;
    last = value;
    param.setTargetAtTime(value, at, tau);
  };
}
