/** Where a direction or a place of the world is on screen. */
import type { Camera } from "@vektor/engine";

export interface Screen {
  /** Once per frame, after the camera. */
  look(camera: Camera, width: number, height: number): void;
  /** `out` gets pixels and pixels per metre. False when it is behind the eye. */
  place(out: Float64Array, x: number, y: number, z: number): boolean;
  /** The same for a direction, as if it were endlessly far. */
  way(out: Float64Array, x: number, y: number, z: number): boolean;
}

export function createScreen(): Screen {
  const eye = new Float64Array(3);
  const f = new Float64Array(3);
  const r = new Float64Array(3);
  const u = new Float64Array(3);
  let [scale, midX, midY] = [1, 0, 0];
  const way = (out: Float64Array, x: number, y: number, z: number): boolean => {
    const deep = x * f[0]! + y * f[1]! + z * f[2]!;
    if (deep < 1e-3) return false;
    const s = scale / deep;
    out[0] = midX + (x * r[0]! + y * r[1]! + z * r[2]!) * s;
    out[1] = midY - (x * u[0]! + y * u[1]! + z * u[2]!) * s;
    out[2] = s;
    return true;
  };
  return {
    look({ position, target, fov, roll }, width, height): void {
      let long = 0;
      for (let i = 0; i < 3; i++) {
        eye[i] = position[i]!;
        f[i] = target[i]! - position[i]!;
        long += f[i]! * f[i]!;
      }
      long = Math.sqrt(long) || 1;
      for (let i = 0; i < 3; i++) f[i]! /= long;
      // Level right and up, then turned with the head.
      const flat = Math.hypot(f[0]!, f[2]!) || 1;
      const [rx, rz] = [-f[2]! / flat, f[0]! / flat];
      const [ux, uy, uz] = [-rz * f[1]!, rz * f[0]! - rx * f[2]!, rx * f[1]!];
      const [c, s] = [Math.cos(roll), Math.sin(roll)];
      r[0] = rx * c + ux * s;
      r[1] = uy * s;
      r[2] = rz * c + uz * s;
      u[0] = ux * c - rx * s;
      u[1] = uy * c;
      u[2] = uz * c - rz * s;
      scale = height / 2 / Math.tan(fov / 2);
      midX = width / 2;
      midY = height / 2;
    },
    place: (out, x, y, z) => way(out, x - eye[0]!, y - eye[1]!, z - eye[2]!),
    way,
  };
}
