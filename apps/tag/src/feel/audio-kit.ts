/** Node builders, generated buffers and the lookup of what a runner touches. */
import { SOLID_STRIDE, Solid, type Sim } from "@vektor/shell";
import { Kind } from "@vektor/tag-wasm";

type Level = Pick<Sim, "solids" | "solidCount">;

/** Scratch: the last point passed to `into`, in the box's frame. */
const local = new Float64Array(3);

function into(solids: Float32Array, at: number, x: number, y: number, z: number): void {
  const vx = x - solids[at + Solid.center]!;
  const vy = y - solids[at + Solid.center + 1]!;
  const vz = z - solids[at + Solid.center + 2]!;
  // By the conjugate of the box's quaternion.
  const qx = -solids[at + Solid.rot]!;
  const qy = -solids[at + Solid.rot + 1]!;
  const qz = -solids[at + Solid.rot + 2]!;
  const w = solids[at + Solid.rot + 3]!;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  local[0] = vx + w * tx + qy * tz - qz * ty;
  local[1] = vy + w * ty + qz * tx - qx * tz;
  local[2] = vz + w * tz + qx * ty - qy * tx;
}

/** How far the point last passed to `into` is outside the box along one of its axes. */
const outside = (solids: Float32Array, at: number, axis: number): number =>
  Math.abs(local[axis]!) - solids[at + Solid.half + axis]!;

/** `Kind` of the solid whose top is nearest to the feet at this point. */
export function surfaceAt({ solids, solidCount }: Level, x: number, y: number, z: number): number {
  let kind: number = Kind.concrete;
  let best = Infinity;
  for (let i = 0; i < solidCount; i++) {
    const at = i * SOLID_STRIDE;
    into(solids, at, x, y, z);
    // The margin lets a capsule stand on an edge.
    if (outside(solids, at, 0) > 0.25 || outside(solids, at, 2) > 0.25) continue;
    const above = local[1]! - solids[at + Solid.half + 1]!;
    if (above < -0.2 || above > 0.25 || Math.abs(above) >= best) continue;
    best = Math.abs(above);
    kind = solids[at + Solid.kind]!;
  }
  return kind;
}

/** `Kind` of a solid within a hand of this point. */
export function wallAt({ solids, solidCount }: Level, x: number, y: number, z: number): number {
  for (let i = 0; i < solidCount; i++) {
    const at = i * SOLID_STRIDE;
    into(solids, at, x, y, z);
    if ([0, 1, 2].every((k) => outside(solids, at, k) <= 0.3)) return solids[at + Solid.kind]!;
  }
  return Kind.concrete;
}

// Everything below allocates: not for per-frame use.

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

export function loop(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.start();
  return node;
}

export function whiteNoise(ctx: AudioContext): AudioBuffer {
  const out = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
  const data = out.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return out;
}

/** Open courtyard: hard slaps off walls about 20 m away and a short, thin tail. */
export function courtyardImpulse(ctx: AudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const out = ctx.createBuffer(2, Math.ceil(0.9 * rate), rate);
  for (let c = 0; c < 2; c++) {
    const data = out.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = (Math.random() * 2 - 1) * Math.exp(-7 * t) * Math.min(1, t / 0.03) * 0.08;
    }
    for (const [ms, level] of [
      [58, 0.5],
      [104, 0.65],
      [121, 0.55],
      [139, 0.4],
      [232, 0.25],
    ] as const) {
      const at = Math.floor(((ms + Math.random() * 6) / 1000) * rate);
      const length = Math.ceil(0.003 * rate);
      for (let i = 0; i < length && at + i < data.length; i++) {
        data[at + i] = (Math.random() * 2 - 1) * level * (1 - i / length);
      }
    }
  }
  return out;
}
