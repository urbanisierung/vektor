/** Between the world and the screen, for what the page lays over the picture. */
export interface Eye {
  position: ArrayLike<number>;
  target: ArrayLike<number>;
  /** Vertical, radians. */
  fov: number;
}
type Axes = { f: number[]; r: number[]; u: number[] };

function axes({ position: p, target: t }: Eye): Axes {
  const f = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
  const l = Math.hypot(...f) || 1;
  for (let i = 0; i < 3; i++) f[i]! /= l;
  const flat = Math.hypot(f[0]!, f[2]!) || 1e-6;
  const r = [-f[2]! / flat, 0, f[0]! / flat];
  const u = [-r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]!];
  return { f, r, u };
}

/** Pixels from the top left; `z` is metres in front of the eye, negative behind it. */
export function project(eye: Eye, width: number, height: number, x: number, y: number, z: number) {
  const { f, r, u } = axes(eye);
  const d = [x - eye.position[0]!, y - eye.position[1]!, z - eye.position[2]!];
  const dot = (a: number[]): number => a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!;
  const far = dot(f);
  const k = height / 2 / Math.tan(eye.fov / 2) / (Math.abs(far) || 1e-6);
  return { x: width / 2 + dot(r) * k, y: height / 2 - dot(u) * k, z: far };
}

/** Where a point of the screen meets the level `y`, or null in the sky. */
export function ground(
  eye: Eye,
  width: number,
  height: number,
  px: number,
  py: number,
  y: number,
): { x: number; z: number } | null {
  const { f, r, u } = axes(eye);
  const k = Math.tan(eye.fov / 2) / (height / 2);
  const [a, b] = [(px - width / 2) * k, (height / 2 - py) * k];
  const d = [0, 1, 2].map((i) => f[i]! + r[i]! * a + u[i]! * b);
  const t = (y - eye.position[1]!) / d[1]!;
  if (!(t > 0)) return null;
  return { x: eye.position[0]! + d[0]! * t, z: eye.position[2]! + d[2]! * t };
}
