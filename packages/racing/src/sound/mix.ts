/** The arithmetic of hearing: which loops, how loud, from where, how high. Nothing here allocates. */

/** Equal-power weights of the two loops around `rpm`. */
export function layers(rpm: number, anchors: readonly number[], out: Float32Array): Float32Array {
  out.fill(0);
  let i = 0;
  while (i < anchors.length - 2 && rpm > anchors[i + 1]!) i++;
  // By ratio: pitch is heard that way.
  const t = Math.log(rpm / anchors[i]!) / Math.log(anchors[i + 1]! / anchors[i]!);
  const k = Math.max(0, Math.min(1, t)) * (Math.PI / 2);
  out[i] = Math.cos(k);
  out[i + 1] = Math.sin(k);
  return out;
}

export const SOUND_SPEED = 343;

/** 1 next to the ear, falling with the metres. */
export const falloff = (metres: number): number => 1 / (1 + (metres / 14) ** 1.35);

/** Pitch of a source that comes closer at `closing` m/s. */
export const doppler = (closing: number): number =>
  SOUND_SPEED / (SOUND_SPEED - Math.max(-120, Math.min(120, closing)));

/** The listener: place and the direction it looks, flat. */
export interface Where {
  x: number;
  y: number;
  z: number;
  fx: number;
  fz: number;
}

export interface Heard {
  level: number;
  pan: number;
  /** Metres. */
  far: number;
  pitch: number;
}

/** A source at x, y, z moving at vx, vy, vz. */
export function heard(
  out: Heard,
  ear: Where,
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
): Heard {
  const dx = x - ear.x;
  const dy = y - ear.y;
  const dz = z - ear.z;
  const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const flat = Math.hypot(ear.fx, ear.fz) || 1;
  // Right of the look (fx, fz) is (-fz, fx).
  const right = far > 0.01 ? (dz * ear.fx - dx * ear.fz) / (flat * far) : 0;
  out.far = far;
  out.level = falloff(far);
  out.pan = Math.max(-1, Math.min(1, right * 0.85));
  out.pitch = far > 0.01 ? doppler(-(vx * dx + vy * dy + vz * dz) / far) : 1;
  return out;
}

/** How much louder a car must be to take a voice from another. */
const STEAL = 1.25;

/**
 * Keeps `voices` (car per voice, -1 free) on the loudest of `count` cars, `own` left out. A voice
 * stays with its car unless another is clearly louder.
 */
export function loudest(level: Float32Array, count: number, own: number, voices: Int16Array): void {
  for (let v = 0; v < voices.length; v++) {
    const car = voices[v]!;
    if (car >= count || car === own || (car >= 0 && !(level[car]! > 0))) voices[v] = -1;
  }
  for (let turn = 0; turn < voices.length; turn++) {
    let best = -1;
    for (let car = 0; car < count; car++) {
      if (car === own || !(level[car]! > 0) || voices.includes(car)) continue;
      if (best < 0 || level[car]! > level[best]!) best = car;
    }
    if (best < 0) return;
    let weakest = 0;
    for (let v = 0; v < voices.length; v++) {
      if (voices[v]! < 0) {
        weakest = v;
        break;
      }
      if (level[voices[v]!]! < level[voices[weakest]!]!) weakest = v;
    }
    const held = voices[weakest]!;
    if (held >= 0 && level[best]! < STEAL * level[held]!) return;
    voices[weakest] = best;
  }
}
