/** What the picture needs of the last seconds: every step is written down, and any moment can be read back. Goals are shown again from it. */
import type { World } from "./world";

/** Steps that it remembers. */
export const LONG = 420;
const BOATS = 6;
const BALLS = 2;
export const BF = 16;
export const LF = 10;
/** Numbers of a boat: place 0, ahead 3, up 6, foam burning 9, whirling 10, under 11, on what 12 (0 air, 1 water, 2 wall), speed 13, steering 14, foam 15. */
/** Numbers of a ball: place 0, turn 3 (quaternion), radius 7, there 8. */

export class Shown {
  readonly boats = new Float32Array(BOATS * BF);
  readonly balls = new Float32Array(BALLS * LF);
  h = new Float32Array(0);
  foam = new Float32Array(0);
  /** The step it is of. */
  tick = 0;
}

/** The moment `f` of the way from step `a` to step `b`, for things of `stride` numbers. What jumped further than `jump` does not slide there. */
function mix(
  from: Float32Array,
  to: Float32Array,
  n: number,
  stride: number,
  jump: number,
  a: number,
  b: number,
  f: number,
): void {
  const p = (a % LONG) * n;
  const q = (b % LONG) * n;
  for (let s = 0; s < n; s += stride) {
    const far = Math.abs(from[q + s]! - from[p + s]!) + Math.abs(from[q + s + 2]! - from[p + s + 2]!) > jump; // prettier-ignore
    const g = far ? 1 : f;
    for (let i = s; i < s + stride; i++) to[i] = from[p + i]! + (from[q + i]! - from[p + i]!) * g;
  }
}

export class Tape {
  private readonly boats = new Float32Array(LONG * BOATS * BF);
  private readonly balls = new Float32Array(LONG * BALLS * LF);
  private readonly turns = new Float64Array(BALLS * 4);
  private h = new Float32Array(0);
  private foam = new Float32Array(0);
  private cells = 0;
  /** Steps written, and since when they are one piece. */
  end = 0;
  private begin = 0;
  readonly shown = new Shown();

  /** Another world. */
  start(world: World): void {
    const n = world.water.h.length;
    if (n !== this.cells) {
      this.cells = n;
      this.h = new Float32Array(n * LONG);
      this.foam = new Float32Array(n * LONG);
      this.shown.h = new Float32Array(n);
      this.shown.foam = new Float32Array(n);
    }
    this.begin = this.end;
    for (let i = 0; i < BALLS; i++) this.turns.set([0, 0.26, 0, 0.965], i * 4);
    this.write(world);
    this.read(this.end - 1);
  }
  write(world: World): void {
    const slot = this.end++ % LONG;
    let o = slot * BOATS * BF;
    const { boats: B, balls: L, turns: q } = this;
    for (const b of world.boats) {
      B[o] = b.x;
      B[o + 1] = b.y;
      B[o + 2] = b.z;
      B[o + 3] = b.fx;
      B[o + 4] = b.fy;
      B[o + 5] = b.fz;
      B[o + 6] = b.ux;
      B[o + 7] = b.uy;
      B[o + 8] = b.uz;
      B[o + 9] = b.boosting ? 1 : 0;
      B[o + 10] = b.whirl > 0 ? 1 : 0;
      B[o + 11] = b.sunk > 0 ? 1 : 0;
      B[o + 12] = b.held ? 1 + b.wall : 0;
      B[o + 13] = b.speed;
      B[o + 14] = b.input.x;
      B[o + 15] = b.foam;
      o += BF;
    }
    o = slot * BALLS * LF;
    let k = 0;
    for (const b of world.balls) {
      // Its turning: a small rotation before the one it has.
      const [x, y, z, w] = [q[k]!, q[k + 1]!, q[k + 2]!, q[k + 3]!];
      const s = 1 / 120;
      const [ax, ay, az] = [b.wx * s, b.wy * s, b.wz * s];
      let nx = x + ax * w + ay * z - az * y;
      let ny = y + ay * w + az * x - ax * z;
      let nz = z + az * w + ax * y - ay * x;
      let nw = w - ax * x - ay * y - az * z;
      const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
      nx *= l;
      ny *= l;
      nz *= l;
      nw *= l;
      L[o] = b.x;
      L[o + 1] = b.y;
      L[o + 2] = b.z;
      L[o + 3] = q[k] = nx;
      L[o + 4] = q[k + 1] = ny;
      L[o + 5] = q[k + 2] = nz;
      L[o + 6] = q[k + 3] = nw;
      L[o + 7] = b.radius;
      L[o + 8] = b.away ? 0 : 1;
      o += LF;
      k += 4;
    }
    this.h.set(world.water.h, slot * this.cells);
    this.foam.set(world.water.foam, slot * this.cells);
  }
  /** The first step that can still be read. */
  get first(): number {
    return Math.max(this.begin, this.end - LONG);
  }
  /** Fills `shown` with the moment `at`, in steps, also between two. */
  read(at: number): Shown {
    const { shown } = this;
    const t = Math.max(this.first, Math.min(this.end - 1, at));
    const a = Math.floor(t);
    const b = Math.min(this.end - 1, a + 1);
    const f = t - a;
    shown.tick = t;
    mix(this.boats, shown.boats, BOATS * BF, BF, 1.6, a, b, f);
    mix(this.balls, shown.balls, BALLS * LF, LF, 2, a, b, f);
    const n = this.cells;
    const [p, q] = [(a % LONG) * n, (b % LONG) * n];
    const { h, foam } = this;
    for (let i = 0; i < n; i++) {
      shown.h[i] = h[p + i]! + (h[q + i]! - h[p + i]!) * f;
      shown.foam[i] = foam[p + i]!;
    }
    return shown;
  }
}
