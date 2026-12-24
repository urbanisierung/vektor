/** Height the pedals take from the bottom corners of a touch screen. */
const THUMBS = 194;

/** Where a mark at (x, y) may stand without a thumb over it: its `y`. */
export const clearOfThumbs = (x: number, y: number, width: number, height: number): number =>
  x > width * 0.3 && x < width * 0.7 ? y : Math.min(y, height - THUMBS);

/** World points to screen pixels, clamped to the edges. Allocates nothing after creation. */
import type { Camera } from "@vektor/engine";

export function createProjector() {
  /** Eye, then the right, up and forward axes. */
  const b = new Float64Array(12);
  let width = 1;
  let height = 1;
  let focal = 1;
  const out = {
    x: 0,
    y: 0,
    off: false,
    view(camera: Camera, w: number, h: number): void {
      const { position: p, target: t } = camera;
      width = w;
      height = h;
      focal = h / 2 / Math.tan(camera.fov / 2);
      const fx = t[0]! - p[0]!;
      const fy = t[1]! - p[1]!;
      const fz = t[2]! - p[2]!;
      const f = Math.hypot(fx, fy, fz) || 1;
      const r = Math.hypot(fx, fz) || 1;
      b[0] = p[0]!;
      b[1] = p[1]!;
      b[2] = p[2]!;
      // right = forward x world up, up = right x forward
      b[3] = -fz / r;
      b[4] = 0;
      b[5] = fx / r;
      b[9] = fx / f;
      b[10] = fy / f;
      b[11] = fz / f;
      b[6] = b[4]! * b[11]! - b[5]! * b[10]!;
      b[7] = b[5]! * b[9]! - b[3]! * b[11]!;
      b[8] = b[3]! * b[10]! - b[4]! * b[9]!;
    },
    /** Sets `x`, `y` and `off`; `margin` keeps clear of the edges. */
    point(x: number, y: number, z: number, margin: number): void {
      const dx = x - b[0]!;
      const dy = y - b[1]!;
      const dz = z - b[2]!;
      const right = dx * b[3]! + dy * b[4]! + dz * b[5]!;
      const up = dx * b[6]! + dy * b[7]! + dz * b[8]!;
      const depth = dx * b[9]! + dy * b[10]! + dz * b[11]!;
      const halfW = width / 2 - margin;
      const halfH = height / 2 - margin;
      let sx = (right / Math.max(depth, 0.1)) * focal;
      let sy = (-up / Math.max(depth, 0.1)) * focal;
      out.off = depth <= 0.1 || Math.abs(sx) > halfW || Math.abs(sy) > halfH;
      if (out.off) {
        // Behind: keep the side, and point down when dead astern.
        if (depth <= 0.1) {
          sx = right;
          sy = Math.abs(right) < 0.5 && Math.abs(up) < 0.5 ? 1 : -up;
        }
        const k = Math.min(halfW / Math.abs(sx || 1e-9), halfH / Math.abs(sy || 1e-9));
        sx *= k;
        sy *= k;
      }
      out.x = Math.round(width / 2 + sx);
      out.y = Math.round(height / 2 + sy);
    },
  };
  return out;
}
