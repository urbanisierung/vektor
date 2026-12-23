/** A cable between two sockets, or one that hangs from its first. Made of rods. */
import type { Material } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { LOOKS } from "./looks";
import { ROD, sculpt } from "./shapes";
import type { Piece, Stage } from "./stage";

const SEGMENTS = 11;
export const CABLE = 0.0085;
/** Seconds from one socket to the next. */
const MOVE = 0.7;

/** Its tip at the origin, the cable leaves along +Y. */
const PLUG = sculpt((m) =>
  m.lathe(
    [
      [0, 0],
      [0, 0.016],
      [0.035, 0.016],
      [0.05, 0.009],
      [0.06, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  ),
);

/** Four points of a Bezier curve that leaves both sockets along `front` and hangs in between. */
export function hang(a: V3, b: V3 | null, front: V3, out: number[]): number[] {
  const reach = b ? 0.12 + 0.12 * Math.hypot(a[0] - b[0], a[2] - b[2]) : 0.12;
  const sag = b ? 0.1 + 0.18 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0;
  const end = b ?? [a[0] + front[0] * 0.13, Math.max(0.25, a[1] - 0.95), a[2] + front[2] * 0.13];
  const lift = b ? -sag : -0.1;
  const back = b ? reach : 0.02;
  out[0] = a[0];
  out[1] = a[1];
  out[2] = a[2];
  out[3] = a[0] + front[0] * reach * 1.4;
  out[4] = a[1] + lift;
  out[5] = a[2] + front[2] * reach * 1.4;
  out[6] = end[0]! + front[0] * back * 1.4;
  out[7] = end[1]! + (b ? -sag : 0.55);
  out[8] = end[2]! + front[2] * back * 1.4;
  out[9] = end[0]!;
  out[10] = end[1]!;
  out[11] = end[2]!;
  return out;
}
export const bezier = (p: ArrayLike<number>, axis: number, t: number): number => {
  const u = 1 - t;
  return (
    u * u * u * p[axis]! +
    3 * u * u * t * p[3 + axis]! +
    3 * u * t * t * p[6 + axis]! +
    t * t * t * p[9 + axis]!
  );
};

export class Cable {
  private readonly rods: Piece[];
  private readonly plugs: readonly [Piece, Piece];
  private readonly from: number[] = [];
  private readonly to: number[] = [];
  /** The curve as it is drawn; also the way of what runs through it. */
  readonly curve = new Float32Array(12);
  /** Where its far end goes or is. */
  readonly goal = [0, 0, 0];
  private t = 1;

  constructor(
    stage: Stage,
    room: number,
    look: Material,
    private readonly a: V3,
    b: V3 | null,
    private readonly front: V3,
    private readonly thick = CABLE,
  ) {
    const rod = stage.part(ROD, look, { castsShadow: false });
    const plug = stage.part(PLUG, LOOKS.rubber, { castsShadow: false });
    this.rods = Array.from({ length: SEGMENTS }, () => rod.add(room));
    this.plugs = [plug.add(room), plug.add(room)];
    hang(a, null, front, this.to);
    this.move(b);
    // A new one is simply there.
    this.t = 1;
    this.draw();
  }

  /** Lets go, or goes to another socket. */
  move(b: V3 | null): void {
    for (let i = 0; i < 12; i++) this.from[i] = this.curve[i] || this.to[i]!;
    hang(this.a, b, this.front, this.to);
    for (let k = 0; k < 3; k++) this.goal[k] = this.to[9 + k]!;
    this.t = 0;
  }

  /** False when it is at rest. Does not allocate. */
  update(dt: number): boolean {
    if (this.t >= 1) return false;
    this.t = Math.min(1, this.t + dt / MOVE);
    this.draw();
    return true;
  }

  private draw(): void {
    const { t, curve } = this;
    // A little too far, and back.
    const s = 1 - (1 - t) ** 3 + 0.12 * Math.sin(t * Math.PI * 3) * (1 - t);
    for (let i = 0; i < 12; i++) curve[i] = this.from[i]! + (this.to[i]! - this.from[i]!) * s;
    let x = curve[0]!;
    let y = curve[1]!;
    let z = curve[2]!;
    for (let i = 0; i < SEGMENTS; i++) {
      const at = (i + 1) / SEGMENTS;
      const nx = bezier(curve, 0, at);
      const ny = bezier(curve, 1, at);
      const nz = bezier(curve, 2, at);
      // Overlap a little: no gaps at the bends.
      const e = 0.06;
      this.rods[i]!.span(
        x - (nx - x) * e,
        y - (ny - y) * e,
        z - (nz - z) * e,
        nx + (nx - x) * e,
        ny + (ny - y) * e,
        nz + (nz - z) * e,
        this.thick,
      );
      x = nx;
      y = ny;
      z = nz;
    }
    this.plug(0, 0, 0.04);
    this.plug(1, 1, 0.96);
  }

  private plug(which: 0 | 1, end: number, near: number): void {
    const { curve } = this;
    const [x, y, z] = [bezier(curve, 0, end), bezier(curve, 1, end), bezier(curve, 2, end)];
    const dx = bezier(curve, 0, near) - x;
    const dy = bezier(curve, 1, near) - y;
    const dz = bezier(curve, 2, near) - z;
    const k = 1 / Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz));
    this.plugs[which].span(x, y, z, x + dx * k, y + dy * k, z + dz * k);
  }

  remove(): void {
    for (const piece of [...this.rods, ...this.plugs]) piece.remove();
  }
}
