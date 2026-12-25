/** Shirt, shorts and hair: bones that hang from the body as pendulums do, are pulled by the wind of the run and swing over. */
import {
  bone,
  clamp,
  COLUMNS,
  multiply,
  noise,
  PARENT,
  type Rig,
  rotate,
  solve,
  TAIL,
} from "@vektor/people";

const HIPS = bone("hips");
const THIGHS = [bone("thighL"), bone("thighR")] as const;
const HEM = Array.from({ length: COLUMNS }, (_, c) => bone(`hem${c}_0`));
const PLAIT = bone("plait0");
/** Outward direction of a column in the rest pose. */
const OUT = Array.from({ length: COLUMNS }, (_, c) => {
  const a = ((c + 0.5) / COLUMNS) * Math.PI * 2;
  return [-Math.sin(a), -Math.cos(a)] as const;
});
const q = new Float32Array(4);
const v = new Float32Array(3);

export class Cloth {
  /** Per column two swings (shirt, shorts), angle outwards and its speed; then the hair: back and aside. */
  private readonly now = new Float32Array(COLUMNS * 2 + 2);
  private readonly speed = new Float32Array(COLUMNS * 2 + 2);
  private readonly last = new Float32Array(6);
  private readonly feel = new Float32Array(3);
  private time = 0;

  constructor(
    private readonly rig: Rig,
    private readonly seed: number,
  ) {}

  update(dt: number, fresh: boolean, vx: number, vz: number): void {
    const { rig, now, speed, last, feel } = this;
    this.time += dt;
    const { at, world, turn } = rig;
    // What the hips feel: weight and their own jerks, in their own frame.
    for (let c = 0; c < 3; c++) {
      const p = at[HIPS * 3 + c]!;
      const s = fresh || dt <= 0 ? 0 : (p - last[c]!) / dt;
      const jerk = fresh || dt <= 0 ? 0 : clamp((s - last[3 + c]!) / dt, -40, 40);
      feel[c] = feel[c]! + ((c === 1 ? -9.81 : 0) - jerk - feel[c]!) * (1 - Math.exp(-18 * dt));
      if (fresh) feel[c] = c === 1 ? -9.81 : 0;
      last[c] = p;
      last[3 + c] = s;
    }
    const inverse = (b: number): void => {
      for (let c = 0; c < 3; c++) q[c] = -world[b * 4 + c]!;
      q[3] = world[b * 4 + 3]!;
    };
    const wind = Math.hypot(vx, vz);
    inverse(HIPS);
    rotate(v, 0, q, 0, feel[0]! - vx * 1.1, feel[1]!, feel[2]! - vz * 1.1);
    const [gx, gy, gz] = [v[0]!, v[1]!, v[2]!];
    const n = Math.max(1, Math.ceil(dt / 0.014));
    const h = Math.min(dt, 0.1) / n;
    const swing = (
      i: number,
      to: number,
      stiff: number,
      damp: number,
      low: number,
      high: number,
    ): number => {
      if (fresh) {
        now[i] = clamp(to, low, high);
        speed[i] = 0;
      }
      for (let s = 0; s < n; s++) {
        speed[i]! += (stiff * (to - now[i]!) - damp * speed[i]!) * h;
        now[i]! += speed[i]! * h;
      }
      if (now[i]! < low || now[i]! > high) {
        now[i] = clamp(now[i]!, low, high);
        speed[i]! *= -0.2;
      }
      return now[i]!;
    };
    for (let c = 0; c < COLUMNS; c++) {
      const [ox, oz] = OUT[c]!;
      const flap = 0.06 * Math.min(wind / 6, 1.2) * noise(this.time * 9 + c * 1.7, c, this.seed);
      const pull = Math.atan2(gx * ox + gz * oz, Math.max(-gy, 3));
      // A thigh that comes up pushes the cloth out.
      const leg = THIGHS[ox < 0 ? 0 : 1]!;
      inverse(HIPS);
      multiply(q, 0, q, 0, world, leg * 4);
      rotate(v, 0, q, 0, 0, -1, 0);
      const push = Math.max(0, v[0]! * ox + v[2]! * oz) * Math.abs(oz);
      const shirt = swing(c, 0.35 * pull + flap, 260, 15, -0.12 + push * 0.35, 0.7);
      const shorts = swing(
        COLUMNS + c,
        0.55 * pull + flap * 1.6 + push * 0.5,
        170,
        12,
        -0.15 + push * 0.6,
        1.1,
      );
      const b = HEM[c]!;
      tilt(turn, b * 4, ox, oz, shirt);
      tilt(turn, (b + 1) * 4, ox, oz, shorts - shirt);
      solve(rig, b, b + 3);
    }
    inverse(PARENT[PLAIT]!);
    rotate(v, 0, q, 0, feel[0]! - vx * 1.6, feel[1]!, feel[2]! - vz * 1.6);
    const back = swing(COLUMNS * 2, Math.atan2(v[2]!, Math.max(-v[1]!, 2)), 90, 7, -0.25, 1.5);
    const aside = swing(COLUMNS * 2 + 1, Math.atan2(v[0]!, Math.max(-v[1]!, 2)), 90, 7, -0.8, 0.8);
    for (let r = 0; r < TAIL; r++) {
      const l = Math.hypot(back, aside);
      const share = r === 0 ? 0.55 : 0.15;
      if (l > 1e-4) tilt(turn, (PLAIT + r) * 4, aside / l, back / l, l * share);
      else tilt(turn, (PLAIT + r) * 4, 1, 0, 0);
    }
    solve(rig, PLAIT, PLAIT + TAIL);
  }
}

/** Rotation that swings what hangs along -Y towards (ox, oz) by an angle. */
function tilt(out: Float32Array, o: number, ox: number, oz: number, angle: number): void {
  const s = Math.sin(angle / 2);
  // Axis: (0,-1,0) x (ox,0,oz).
  out[o] = -oz * s;
  out[o + 1] = 0;
  out[o + 2] = ox * s;
  out[o + 3] = Math.cos(angle / 2);
}
