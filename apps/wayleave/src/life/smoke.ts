/** Smoke of works and of houses: soft puffs, and only over what is near the camera. */
import { type Engine, ParticleKind } from "@vektor/engine";

/** Of a chimney: x, y, z, puffs a second, metres a second upwards, metres to which it is worth it. */
export const SOURCE = 6;

/** Writes the numbers of at most `out.length` sources that can be seen from `eye` into `out`, the nearest; how many they are. */
export function nearest(
  out: Int32Array,
  away: Float64Array,
  sources: Float32Array,
  eye: ArrayLike<number>,
): number {
  let n = 0;
  for (let i = 0; i * SOURCE < sources.length; i++) {
    const o = i * SOURCE;
    const [dx, dy, dz] = [
      sources[o]! - eye[0]!,
      sources[o + 1]! - eye[1]!,
      sources[o + 2]! - eye[2]!,
    ];
    const far = dx * dx + dy * dy + dz * dz;
    if (far > sources[o + 5]! ** 2) continue;
    let at = n < out.length ? n++ : n;
    // Sorted as it goes in: the list is short.
    while (at > 0 && away[at - 1]! > far) {
      if (at < out.length) {
        away[at] = away[at - 1]!;
        out[at] = out[at - 1]!;
      }
      at--;
    }
    if (at < out.length) {
      away[at] = far;
      out[at] = i;
    }
  }
  return n;
}

export interface Smoke {
  update(dt: number, sources: Float32Array): void;
}

/** The engine takes 256 places a frame, and the special buildings want some of them. */
export function createSmoke(engine: Engine, lean: boolean): Smoke {
  const chosen = new Int32Array(lean ? 20 : 64);
  const away = new Float64Array(chosen.length);
  let count = 0;
  let since = 1;
  let of: Float32Array | undefined;
  return {
    update(dt, sources) {
      since += dt;
      if (since > 0.5 || of !== sources) {
        since = 0;
        of = sources;
        count = nearest(chosen, away, sources, engine.camera.position);
      }
      const { wind } = engine.environment;
      for (let i = 0; i < count; i++) {
        const o = chosen[i]! * SOURCE;
        engine.effects.emit(
          ParticleKind.smoke,
          sources[o]!,
          sources[o + 1]!,
          sources[o + 2]!,
          wind[0] * 0.6,
          sources[o + 4]!,
          wind[1] * 0.6,
          sources[o + 3]! * dt,
        );
      }
    },
  };
}
