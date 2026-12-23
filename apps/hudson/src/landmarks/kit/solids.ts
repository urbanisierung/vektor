/** `packages/newyork/data/landmarks.bin`, before gzip: what an aircraft can touch. Format: README.md. */
import type { V3 } from "@vektor/shell";
import { make, type Model, placer } from "./model";

const MAGIC = 0x314c594e;
export const MOST = 4096;

export function solidsOf(models: readonly Model[]): Uint8Array<ArrayBuffer> {
  const words = models.flatMap((model) => {
    const place = placer(model);
    return make(model).solids.map(({ a, b, wide, high, flags }) => {
      const [p, q] = [place(a), place(b)];
      const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const flat = Math.hypot(d[0], d[2]);
      const long = Math.hypot(flat, d[1]);
      // The box lies along its z: turned around the vertical, then tilted. Upright ones keep the model's axes.
      const upright = flat < long * 0.02;
      const yaw = upright ? (-(model.bearing ?? 0) * Math.PI) / 180 : Math.atan2(d[0], d[2]);
      const pitch = upright ? 0 : -Math.atan2(d[1], flat);
      const [sy, cy] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
      const [sp, cp] = [Math.sin(pitch / 2), Math.cos(pitch / 2)];
      return {
        numbers: [
          (p[0] + q[0]) / 2,
          (p[1] + q[1]) / 2,
          (p[2] + q[2]) / 2,
          wide / 2,
          (upright ? long : high) / 2,
          (upright ? high : long) / 2,
          cy * sp,
          sy * cp,
          -sy * sp,
          cy * cp,
        ],
        flags,
      };
    });
  });
  if (words.length > MOST) throw new Error(`${words.length} solids`);
  const out = new DataView(new ArrayBuffer(8 + words.length * 44));
  out.setUint32(0, MAGIC, true);
  out.setUint32(4, words.length, true);
  words.forEach(({ numbers, flags }, i) => {
    numbers.forEach((n, k) => out.setFloat32(8 + i * 44 + k * 4, n, true));
    out.setUint32(8 + i * 44 + 40, flags, true);
  });
  return new Uint8Array(out.buffer);
}
