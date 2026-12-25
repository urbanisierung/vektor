/**
 * Hems, scarf ends and plaits as chains of points that fall, swing, catch the wind and stay off the legs. The bones
 * of each chain then point along it.
 */
import { frame, turnTo } from "@vektor/people";
import {
  bone,
  COLUMNS,
  multiply,
  PARENT,
  type Rig,
  rotate,
  ROWS,
  solve,
  TAIL,
} from "@vektor/people";

interface Chain {
  bones: readonly number[];
  /** Index of its first point; one more than bones. */
  at: number;
  /** Rest lengths, and the way to the last point in the rest pose. */
  lengths: number[];
  outward: readonly [number, number, number];
  /** Undo the rest direction, a quaternion per bone. */
  undo: Float32Array;
  hem: number;
  /** Back to the shape it was cut in, per second; what the air does to it. */
  stiff: number;
  drag: number;
}

const row = (name: (r: number) => string, n: number): number[] =>
  Array.from({ length: n }, (_, r) => bone(name(r)));
const LEGS = ["L", "R"].map(
  (s) => [bone(`thigh${s}`), bone(`shin${s}`), bone(`foot${s}`)] as const,
);
const CHEST = bone("chest");
const HIPS = bone("hips");
const GRAVITY = 9.8;
const TURNS = 4;

export class Cloth {
  private readonly chains: Chain[] = [];
  private readonly now: Float64Array;
  private readonly before: Float64Array;
  private readonly want: Float64Array;
  private started = false;
  private readonly k: number;

  /** `open`: the hem is a coat, open in front. `long`: metres from the hips to the hem. */
  constructor(
    private readonly rig: Rig,
    private readonly open: boolean,
    parts: { hem: boolean; scarf: boolean; plait: boolean },
    stiff = 5,
  ) {
    const { rest } = rig;
    this.k = rest[bone("head") * 3 + 1]! / 1.525;
    let points = 0;
    const add = (
      bones: number[],
      outward: [number, number, number],
      hem: number,
      s: number,
      drag: number,
    ) => {
      const p = (i: number, c: number): number => rest[bones[i]! * 3 + c]!;
      const n = bones.length;
      const lengths: number[] = [];
      const undo = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const [a, b] = i + 1 < n ? [i, i + 1] : [i - 1, i];
        const d = [0, 1, 2].map((c) => p(b, c) - p(a, c)) as [number, number, number];
        lengths.push(Math.hypot(...d));
        frame(undo, i * 4, ...d, ...outward);
        for (let c = 0; c < 3; c++) undo[i * 4 + c]! *= -1;
      }
      this.chains.push({ bones, at: points, lengths, outward, undo, hem, stiff: s, drag });
      points += n + 1;
    };
    if (parts.hem)
      for (let c = 0; c < COLUMNS; c++) {
        const a = ((c + 0.5) / COLUMNS) * Math.PI * 2;
        add(
          row((r) => `hem${c}_${r}`, ROWS),
          [-Math.sin(a), 0, -Math.cos(a)],
          c,
          stiff,
          1.6,
        );
      }
    if (parts.scarf) {
      add(
        row((r) => `scarfA${r}`, TAIL),
        [0, 0, -1],
        -1,
        1.5,
        2.6,
      );
      add(
        row((r) => `scarfB${r}`, TAIL),
        [0, 0, 1],
        -1,
        1.5,
        2.6,
      );
    }
    if (parts.plait)
      add(
        row((r) => `plait${r}`, TAIL),
        [0, 0, 1],
        -1,
        3,
        1,
      );
    this.now = new Float64Array(points * 3);
    this.before = new Float64Array(points * 3);
    this.want = new Float64Array(points * 3);
  }

  /** After the body is posed. `wind` along x and z, metres per second. */
  update(dt: number, windX: number, windZ: number, time: number): void {
    const { rig, chains, now, before, want, k } = this;
    const { rest, world, at } = rig;
    // Where everything would be if it were stiff.
    let jump = 0;
    for (const c of chains) {
      const p = PARENT[c.bones[0]!]!;
      const n = c.bones.length;
      for (let i = 0; i <= n; i++) {
        const b = c.bones[Math.min(i, n - 1)]! * 3;
        for (let a = 0; a < 3; a++) {
          const extra = i === n ? rest[b + a]! - rest[c.bones[n - 2]! * 3 + a]! : 0;
          tmp[a] = rest[b + a]! + extra - rest[p * 3 + a]!;
        }
        rotate(tmp, 3, world, p * 4, tmp[0]!, tmp[1]!, tmp[2]!);
        const o = (c.at + i) * 3;
        for (let a = 0; a < 3; a++) want[o + a] = at[p * 3 + a]! + tmp[3 + a]!;
        jump = Math.max(jump, Math.abs(want[o]! - now[o]!), Math.abs(want[o + 2]! - now[o + 2]!));
      }
    }
    if (!this.started || jump > 2.5) {
      now.set(want);
      before.set(want);
      this.started = true;
    }
    if (dt <= 0) return this.point();
    const steps = dt > 0.012 ? 2 : 1;
    const h = Math.min(dt, 0.034) / steps;
    for (let s = 0; s < steps; s++) {
      const part = (s + 1) / steps;
      for (const c of chains) {
        const n = c.bones.length;
        for (let i = 0; i <= n; i++) {
          const o = (c.at + i) * 3;
          if (i === 0) {
            for (let a = 0; a < 3; a++) {
              before[o + a] = now[o + a]!;
              now[o + a]! += (want[o + a]! - now[o + a]!) * part;
            }
            continue;
          }
          const gust =
            0.7 +
            0.5 * Math.sin(time * 2.3 + c.at * 0.9 + i * 0.6) +
            0.3 * Math.sin(time * 5.1 + c.at * 2.3);
          const air = c.drag * (0.4 + (0.6 * i) / n);
          const back = c.stiff * (1.4 - i / n) * 6;
          for (let a = 0; a < 3; a++) {
            const x = now[o + a]!;
            const v = (x - before[o + a]!) / h;
            const wind = a === 0 ? windX * gust : a === 2 ? windZ * gust : 0;
            const force = (wind - v) * air + (want[o + a]! - x) * back - (a === 1 ? GRAVITY : 0);
            before[o + a] = x;
            now[o + a] = x + (v + force * h) * h;
          }
        }
      }
      for (let t = 0; t < TURNS; t++) {
        for (const c of chains) {
          const n = c.bones.length;
          for (let i = 0; i < n; i++)
            this.keep(c.at + i, c.at + i + 1, c.lengths[i]!, i === 0 ? 0 : 0.5, 1);
          // Neighbours in a hem hold each other.
          if (c.hem >= 0 && !(this.open && c.hem === COLUMNS - 1)) {
            const other = chains[(c.hem + 1) % COLUMNS]!;
            for (let i = 1; i <= n; i++) {
              const [p, q] = [(c.at + i) * 3, (other.at + i) * 3];
              const far = Math.hypot(
                want[p]! - want[q]!,
                want[p + 1]! - want[q + 1]!,
                want[p + 2]! - want[q + 2]!,
              );
              this.keep(c.at + i, other.at + i, far, 0.5, 0.7);
            }
          }
        }
        this.clear(k);
      }
    }
    this.point();
  }

  /** Bones along the chains. */
  private point(): void {
    const { rig, chains, now } = this;
    const { world } = rig;
    for (const c of chains) {
      const p = PARENT[c.bones[0]!]!;
      rotate(tmp, 0, world, p * 4, ...c.outward);
      let parent = p;
      c.bones.forEach((b, i) => {
        const o = (c.at + i) * 3;
        frame(
          q,
          0,
          now[o + 3]! - now[o]!,
          now[o + 4]! - now[o + 1]!,
          now[o + 5]! - now[o + 2]!,
          tmp[0]!,
          tmp[1]!,
          tmp[2]!,
        );
        multiply(q, 0, q, 0, c.undo, i * 4);
        turnTo(rig, b, parent, q);
        solve(rig, b, b + 1);
        parent = b;
      });
    }
  }

  /** Two points at a distance; `share` of the way is the first one's. */
  private keep(a: number, b: number, far: number, share: number, hard: number): void {
    const { now } = this;
    const [p, r] = [a * 3, b * 3];
    const [x, y, z] = [now[r]! - now[p]!, now[r + 1]! - now[p + 1]!, now[r + 2]! - now[p + 2]!];
    const d = Math.hypot(x, y, z) || 1e-6;
    const f = ((d - far) / d) * hard;
    now[p]! += x * f * share;
    now[p + 1]! += y * f * share;
    now[p + 2]! += z * f * share;
    now[r]! -= x * f * (1 - share);
    now[r + 1]! -= y * f * (1 - share);
    now[r + 2]! -= z * f * (1 - share);
  }

  /** Hems off the legs, scarves off the chest. */
  private clear(k: number): void {
    const { now, chains, rig } = this;
    const { at, world } = rig;
    for (const c of chains) {
      for (let i = 1; i <= c.bones.length; i++) {
        const o = (c.at + i) * 3;
        if (c.hem >= 0) {
          if (this.open)
            for (const [thigh, shin, foot] of LEGS) {
              this.push(o, thigh * 3, shin * 3, 0.105 * k, 0.085 * k);
              this.push(o, shin * 3, foot * 3, 0.085 * k, 0.07 * k);
            }
          else this.drape(o, c.outward, k);
          continue;
        }
        // In front of the chest or behind it, seen from the chest.
        const w = CHEST * 4;
        const x = now[o]! - at[CHEST * 3]!;
        const y = now[o + 1]! - at[CHEST * 3 + 1]!;
        const z = now[o + 2]! - at[CHEST * 3 + 2]!;
        rotate(tmp, 3, world, w, 0, 0, c.outward[2]);
        const depth = x * tmp[3]! + y * tmp[4]! + z * tmp[5]!;
        const least = (c.outward[2] < 0 ? 0.138 : 0.135) * k;
        if (depth < least) {
          now[o]! += tmp[3]! * (least - depth);
          now[o + 1]! += tmp[4]! * (least - depth);
          now[o + 2]! += tmp[5]! * (least - depth);
        }
      }
    }
  }
  /** A closed skirt lies around both legs together: as far out as the leg that reaches farthest. */
  private drape(o: number, outward: readonly [number, number, number], k: number): void {
    const { now } = this;
    const { at, world } = this.rig;
    rotate(tmp, 3, world, HIPS * 4, ...outward);
    const n = Math.hypot(tmp[3]!, tmp[5]!) || 1;
    const [dx, dz] = [tmp[3]! / n, tmp[5]! / n];
    let least = -Infinity;
    for (const leg of LEGS)
      for (let j = 0; j < 2; j++) {
        const [a, b] = [leg[j]! * 3, leg[j + 1]! * 3];
        // Where this bone is at the height of the point.
        const t = Math.min(
          1,
          Math.max(0, (at[a + 1]! - now[o + 1]!) / (at[a + 1]! - at[b + 1]! || 1e-6)),
        );
        const x = at[a]! + (at[b]! - at[a]!) * t;
        const z = at[a + 2]! + (at[b + 2]! - at[a + 2]!) * t;
        least = Math.max(least, x * dx + z * dz + (j === 0 ? 0.1 - 0.02 * t : 0.08 - 0.01 * t) * k);
      }
    const short = least + 0.012 * k - now[o]! * dx - now[o + 2]! * dz;
    if (short <= 0) return;
    now[o]! += dx * short;
    now[o + 2]! += dz * short;
  }
  private push(o: number, a: number, b: number, ra: number, rb: number): void {
    const { now } = this;
    const { at } = this.rig;
    const [ux, uy, uz] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!, at[b + 2]! - at[a + 2]!];
    const [wx, wy, wz] = [now[o]! - at[a]!, now[o + 1]! - at[a + 1]!, now[o + 2]! - at[a + 2]!];
    const t = Math.min(
      1,
      Math.max(0, (ux * wx + uy * wy + uz * wz) / (ux * ux + uy * uy + uz * uz)),
    );
    const [x, y, z] = [wx - ux * t, wy - uy * t, wz - uz * t];
    const d = Math.hypot(x, y, z) || 1e-6;
    const r = ra + (rb - ra) * t;
    if (d >= r) return;
    const f = (r - d) / d;
    now[o]! += x * f;
    now[o + 1]! += y * f;
    now[o + 2]! += z * f;
  }
}
const tmp = new Float32Array(6);
const q = new Float32Array(4);
