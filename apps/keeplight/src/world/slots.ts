/** Matrices for things of which some are not there yet: a free place is all zeros and draws nothing. */
import type { Engine, Transforms } from "@vektor/engine";

export interface Slots {
  readonly transforms: Transforms;
  /** All indices, for a batch. */
  readonly all: Uint32Array<ArrayBuffer>;
  readonly matrices: Float32Array<ArrayBuffer>;
  put(i: number, x: number, y: number, z: number, yaw: number, scale: number, tall?: number): void;
  clear(i: number): void;
  /** Sends what changed, if anything did. */
  flush(): void;
}

export function createSlots(engine: Engine, count: number): Slots {
  const transforms = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  let changed = true;
  return {
    transforms,
    all: Uint32Array.from({ length: count }, (_, i) => i),
    matrices,
    put(i, x, y, z, yaw, scale, tall = scale) {
      const o = i * 16;
      const [s, c] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale];
      matrices[o] = matrices[o + 10] = c;
      matrices[o + 2] = -s;
      matrices[o + 8] = s;
      matrices[o + 5] = tall;
      matrices[o + 12] = x;
      matrices[o + 13] = y;
      matrices[o + 14] = z;
      matrices[o + 15] = 1;
      changed = true;
    },
    clear(i) {
      matrices.fill(0, i * 16, i * 16 + 16);
      changed = true;
    },
    flush() {
      if (!changed) return;
      changed = false;
      transforms.write(matrices);
    },
  };
}
