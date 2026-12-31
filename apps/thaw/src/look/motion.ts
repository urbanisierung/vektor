/** How the figure moves: an attitude for every state of the rules, feet that stay where they tread, hands that stay on their edge. */
import type { Doing, FoeKind, HeroLike } from "./people";
import { BODY, DUEL, MOVE } from "../core/tuning";
import { mixPose, P, pose, type Pose, type Rig, type Some } from "./rig";

const { PI, sin, cos, abs, min, max, exp, floor } = Math;
const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number): number => {
  const u = clamp(v);
  return u * u * (3 - 2 * u);
};
/** Attitudes are written as seen from where one looks to: a hand's place and the blade's way turn with the chest. */
function posed(more: Some, chest = 0): Pose {
  const out = pose(more);
  const [s, c] = [sin(chest), cos(chest)];
  for (const [x, z] of [
    [P.handLX, P.handLZ],
    [P.handRX, P.handRZ],
    [P.aimX, P.aimZ],
  ] as const) {
    if (!chest) break;
    const [a, b] = [out[x]!, out[z]!];
    out[x] = c * a - s * b;
    out[z] = s * a + c * b;
  }
  return out;
}
const STAND = posed({ hipY: -0.018, hipRoll: 0.03, roll: -0.05, headPitch: 0.03, handLX: 0.2, handLY: -0.33, handLZ: 0.24, elbowL: 0.3, handRX: -0.22, handRY: -0.47, handRZ: 0.05, footLX: 0.02, footLZ: 0.09, footRX: -0.02, footRZ: -0.1 }); // prettier-ignore
const CAREFUL = posed({ hipY: -0.075, hipPitch: 0.06, pitch: 0.16, headPitch: 0.05, handLX: 0.14, handLY: -0.13, handLZ: 0.42, elbowL: 0.35, handRX: -0.34, handRY: -0.3, handRZ: 0.02, elbowR: 0.7, knee: 0.03 }); // prettier-ignore
const RUN = posed({ hipY: -0.075, hipPitch: 0.12, pitch: 0.2, headPitch: -0.16, handLX: 0.16, handLY: -0.24, handLZ: 0.32, elbowL: 0.45, handRX: -0.2, handRY: -0.3, handRZ: 0.05, elbowR: 0.4, skirtPitch: 0.3 }); // prettier-ignore
const SKID = posed({ hipY: -0.19, hipZ: -0.1, hipPitch: -0.18, pitch: 0.08, headPitch: 0.12, handLX: 0.3, handLY: -0.05, handLZ: 0.36, elbowL: 0.8, handRX: -0.42, handRY: -0.02, handRZ: -0.12, elbowR: 1, footLZ: 0.36, footLP: -0.3, footRZ: -0.02, footRP: 0.2, skirtPitch: -0.3 }); // prettier-ignore
const CROUCH = posed({ hipY: -0.43, hipZ: -0.06, hipPitch: 0.35, pitch: 0.45, headPitch: -0.5, handLX: 0.16, handLY: -0.3, handLZ: 0.32, elbowL: 0.4, handRX: -0.2, handRY: -0.42, handRZ: 0.2, footLZ: 0.2, footRZ: -0.2, footRY: 0.05, footRP: 0.7, knee: 0.18, skirtPitch: -0.2 }); // prettier-ignore
const CRAWL = posed({ hipY: -0.42, hipZ: -0.18, hipPitch: 0.95, pitch: 0.42, headPitch: -0.95, hold: 1, handLX: 0.16, handLY: 0.2, handLZ: 0.42, handRX: -0.17, handRY: 0.06, handRZ: 0.4, elbowL: 0.4, elbowR: 0.4, footLX: 0.03, footLZ: -0.58, footLP: 1.2, footRX: -0.03, footRZ: -0.58, footRP: 1.2, knee: 0.08, skirtPitch: 0.5 }); // prettier-ignore
const SLIDE = posed({ hipY: -0.66, hipZ: -0.1, hipPitch: -0.62, pitch: 0.25, headPitch: 0.25, hold: 0, handLX: 0.24, handLY: 0.05, handLZ: 0.36, elbowL: 0.6, handRX: -0.34, handRY: -0.36, handRZ: -0.3, elbowR: 0.6, footLZ: 0.62, footLY: 0.03, footLP: -0.5, footRZ: 0.12, footRX: -0.1, footRP: 0.1, skirtPitch: -0.5 }); // prettier-ignore
const WIND = posed({ hipY: -0.2, hipZ: -0.05, hipPitch: 0.32, pitch: 0.34, headPitch: -0.45, handLX: 0.24, handLY: -0.36, handLZ: -0.16, elbowL: 0.5, handRX: -0.26, handRY: -0.36, handRZ: -0.3, elbowR: 0.5, footLZ: 0.08, footRZ: -0.08 }); // prettier-ignore
const RISE = posed({ hipY: 0.1, hipPitch: -0.05, pitch: -0.08, headPitch: -0.45, hold: 1, handLX: 0.16, handLY: 2.0, handLZ: 0.26, handRX: -0.16, handRY: 2.0, handRZ: 0.26, footLZ: -0.12, footLY: 0.05, footLP: 0.9, footRZ: -0.2, footRY: 0.1, footRP: 1 }); // prettier-ignore
/** The long leap, from its first step to its last. */
const LEAP_UP = posed({ hipY: 0.02, hipPitch: 0.1, pitch: 0.12, headPitch: -0.16, handLX: 0.18, handLY: 0.12, handLZ: 0.44, elbowL: 0.6, handRX: -0.32, handRY: -0.2, handRZ: -0.38, elbowR: 0.5, footLZ: 0.42, footLY: 0.4, footLP: 0.1, footRZ: -0.62, footRY: 0.16, footRP: 1.1, skirtPitch: 0.42 }); // prettier-ignore
const LEAP_MID = posed({ hipY: 0.03, hipPitch: 0.16, pitch: 0.2, headPitch: -0.24, handLX: 0.24, handLY: 0.1, handLZ: 0.4, elbowL: 0.8, handRX: -0.4, handRY: 0.02, handRZ: -0.3, elbowR: 0.9, footLZ: 0.62, footLY: 0.36, footLP: -0.05, footRZ: -0.7, footRY: 0.36, footRP: 1.3, skirtPitch: 0.5 }); // prettier-ignore
const LEAP_DOWN = posed({ hipY: -0.03, hipPitch: 0.04, pitch: 0.24, headPitch: -0.12, handLX: 0.26, handLY: 0.02, handLZ: 0.34, elbowL: 0.9, handRX: -0.42, handRY: 0.0, handRZ: -0.06, elbowR: 0.9, footLZ: 0.36, footLY: 0.1, footLP: -0.15, footRZ: -0.34, footRY: 0.34, footRP: 0.8, skirtPitch: 0.1 }); // prettier-ignore
const HOP = posed({ hipY: 0.03, hipPitch: -0.02, pitch: 0.02, headPitch: -0.3, handLX: 0.22, handLY: 0.42, handLZ: 0.24, elbowL: 0.5, handRX: -0.22, handRY: 0.42, handRZ: 0.24, elbowR: 0.5, footLZ: 0.0, footLP: 0.9, footLY: 0.05, footRZ: -0.16, footRY: 0.16, footRP: 1.1 }); // prettier-ignore
const FALL = posed({ hipY: 0.0, hipPitch: 0.06, pitch: 0.14, headPitch: 0.25, handLX: 0.42, handLY: 0.14, handLZ: 0.2, elbowL: 1, handRX: -0.46, handRY: 0.18, handRZ: 0.0, elbowR: 1, footLZ: 0.22, footLY: 0.26, footLP: 0.4, footRZ: -0.26, footRY: 0.22, footRP: 0.9, knee: 0.1, skirtPitch: -0.35 }); // prettier-ignore
const LAND = posed({ hipY: -0.3, hipZ: -0.07, hipPitch: 0.42, pitch: 0.34, headPitch: -0.5, handLX: 0.3, handLY: -0.26, handLZ: 0.24, elbowL: 0.8, handRX: -0.36, handRY: -0.26, handRZ: 0.06, elbowR: 0.8, footLZ: 0.16, footRZ: -0.14, knee: 0.14 }); // prettier-ignore
const HARD = posed({ hipY: -0.52, hipZ: -0.1, hipPitch: 0.7, pitch: 0.6, headPitch: -0.2, hold: 1, handLX: 0.24, handLY: 0.3, handLZ: 0.34, handRX: -0.2, handRY: 0.05, handRZ: 0.36, elbowL: 0.6, elbowR: 0.6, footLZ: 0.16, footRZ: -0.24, footRY: 0.05, footRP: 0.9, knee: 0.22 }); // prettier-ignore
const HANG = posed({ hipY: 0.16, hipZ: -0.02, hipPitch: 0.04, pitch: -0.02, headPitch: -0.35, hold: 1, handLX: 0.17, handLY: 2.0, handLZ: 0.3, handRX: -0.17, handRY: 2.0, handRZ: 0.3, elbowL: 0.5, elbowR: 0.5, footLX: -0.02, footLZ: 0.02, footLY: 0.08, footLP: 1, footRX: 0.02, footRZ: -0.1, footRY: 0.16, footRP: 1.15 }); // prettier-ignore
const CLIMB = posed({ hipY: -0.05, hipZ: -0.1, hipPitch: 0.06, pitch: 0.02, headPitch: -0.4, hold: 1, handLX: 0.2, handLY: 1.75, handLZ: 0.22, handRX: -0.2, handRY: 1.4, handRZ: 0.22, elbowL: 0.7, elbowR: 0.7, footLX: 0.06, footLY: 0.1, footLZ: 0.16, footLP: 0.2, footRX: -0.06, footRY: 0.4, footRZ: 0.16, footRP: 0.2, knee: 0.35 }); // prettier-ignore
const SWIM = posed({ hipY: 0.1, hipZ: -0.16, hipPitch: 0.5, pitch: 0.12, headPitch: -0.5, handLX: 0.2, handLY: 0.1, handLZ: 0.46, elbowL: 0.8, handRX: -0.3, handRY: -0.1, handRZ: 0.36, elbowR: 0.9, footLZ: -0.4, footLY: 0.2, footLP: 1.1, footRZ: -0.6, footRY: 0.4, footRP: 1.2, skirtPitch: 0.4 }); // prettier-ignore
const MELT = posed({ hipY: -0.04, hipPitch: 0.04, pitch: 0.12, headPitch: 0.02, handLX: 0.06, handLY: 0.06, handLZ: 0.5, elbowL: 0.3, handRX: -0.14, handRY: -0.02, handRZ: 0.3, elbowR: 0.6, footLZ: 0.24, footRZ: -0.18, footRP: 0.1 }); // prettier-ignore
const TURNED = 0.62;
const fencer = (more: Some): Pose =>
  posed({ hipY: -0.11, hipYaw: 0.3, yaw: TURNED - 0.3, pitch: 0.06, headYaw: -TURNED, handLX: 0.34, handLY: -0.1, handLZ: -0.3, elbowL: 0.7, handRX: -0.12, handRY: -0.16, handRZ: 0.36, elbowR: 0.2, aimX: 0.06, aimY: 0.34, aimZ: 0.9, footRX: 0.04, footRZ: 0.3, footLX: 0.0, footLZ: -0.26, knee: 0.1, ...more }, TURNED); // prettier-ignore
const GUARD = fencer({});
const DRAWN = fencer({
  handRX: 0.08,
  handRY: -0.34,
  handRZ: 0.12,
  aimY: -0.2,
  aimZ: 0.5,
  aimX: 0.6,
});
const LUNGE_BACK = fencer({ hipZ: -0.1, handRZ: 0.1, handRY: -0.08, elbowR: 0.6, aimY: 0.06, aimZ: 1 }); // prettier-ignore
const LUNGE = fencer({ hipY: -0.26, hipZ: 0.24, pitch: 0.2, handRX: -0.02, handRY: 0.0, handRZ: 0.54, aimX: 0, aimY: 0.02, aimZ: 1, handLX: 0.3, handLY: -0.02, handLZ: -0.44, footRZ: 0.62, footLZ: -0.36, footLP: 0.35, footLY: 0.02, skirtPitch: 0.3 }); // prettier-ignore
const PARRY = fencer({ hipY: -0.13, hipZ: -0.07, pitch: -0.06, handRX: -0.02, handRY: 0.03, handRZ: 0.32, elbowR: 0.9, aimX: 0.62, aimY: 0.76, aimZ: 0.3 }); // prettier-ignore
const HURT = fencer({ hipY: -0.13, hipZ: -0.16, hipPitch: -0.12, pitch: 0.42, headPitch: 0.25, handLX: 0.3, handLY: 0.02, handLZ: 0.1, handRX: -0.36, handRY: -0.12, handRZ: 0.1, aimX: -0.5, aimY: 0.5, aimZ: 0.4, footRZ: 0.16, footLZ: -0.32 }); // prettier-ignore
const KNEEL = posed({ hipY: -0.46, hipZ: -0.1, hipPitch: 0.1, pitch: 0.5, headPitch: 0.5, handLX: 0.12, handLY: -0.42, handLZ: 0.3, handRX: -0.12, handRY: -0.42, handRZ: 0.28, footLZ: -0.42, footLP: 1.2, footRZ: -0.4, footRP: 1.2, knee: 0.14 }); // prettier-ignore
const LIE = posed({ hipY: -0.78, hipZ: -0.05, hipPitch: 1.35, pitch: 0.12, headPitch: -0.1, headYaw: 0.9, hold: 1, handLX: 0.3, handLY: 0.06, handLZ: 0.5, handRX: -0.3, handRY: 0.05, handRZ: 0.26, footLZ: -0.72, footLP: 1.4, footRX: 0.02, footRZ: -0.5, footRP: 1.4, knee: 0.3 }); // prettier-ignore

/** Guards: their pikes and blades, seen as she sees them. */
const AT_REST: Readonly<Record<string, Pose>> = {
  pike: posed({ handRX: -0.24, handRY: -0.18, handRZ: 0.2, elbowR: 0.5, aimX: 0, aimY: 1, aimZ: 0.06, handLX: 0.22, handLY: -0.5, handLZ: 0.02 }), // prettier-ignore
  page: posed({ handRX: -0.08, handRY: -0.42, handRZ: 0.2, aimX: 0.1, aimY: -1, aimZ: 0.1, handLX: 0.06, handLY: -0.4, handLZ: 0.2 }), // prettier-ignore
  porter: posed({ handRX: -0.16, handRY: -0.3, handRZ: 0.3, aimX: 0.2, aimY: 1, aimZ: 0.1, handLX: 0.18, handLY: -0.22, handLZ: 0.36 }), // prettier-ignore
  master: posed({ handRX: -0.24, handRY: -0.45, handRZ: 0.12, aimX: -0.1, aimY: -0.5, aimZ: 0.8, handLX: 0.18, handLY: -0.3, handLZ: -0.2, hipRoll: 0.04, roll: -0.06 }), // prettier-ignore
  host: posed({ handRX: -0.1, handRY: -0.36, handRZ: 0.3, aimX: 0, aimY: -1, aimZ: 0.04, handLX: 0.02, handLY: -0.33, handLZ: 0.3, elbowL: 0.6, elbowR: 0.6 }), // prettier-ignore
};
const LEVEL = fencer({ handRY: -0.26, handRZ: 0.2, handLX: 0.2, handLY: -0.2, handLZ: 0.46, aimX: 0.05, aimY: 0.12, aimZ: 1 }); // prettier-ignore
const RAISED = fencer({ hipZ: -0.08, pitch: -0.12, handRX: -0.12, handRY: 0.34, handRZ: -0.02, elbowR: 1, aimX: 0.1, aimY: 0.7, aimZ: -0.7, handLX: 0.2, handLY: 0.05, handLZ: 0.4 }); // prettier-ignore
const DRAWN_BACK = fencer({ hipZ: -0.16, pitch: -0.05, handRX: -0.2, handRY: -0.1, handRZ: -0.24, elbowR: 0.8, aimX: 0.02, aimY: 0.08, aimZ: 1, handLX: 0.2, handLY: -0.1, handLZ: 0.4 }); // prettier-ignore
const SWUNG = fencer({ hipY: -0.24, hipZ: 0.18, pitch: 0.46, handRX: 0.02, handRY: -0.2, handRZ: 0.5, aimX: 0.1, aimY: -0.4, aimZ: 0.9, handLX: 0.2, handLY: -0.2, handLZ: 0.1, footRZ: 0.56, footLZ: -0.34 }); // prettier-ignore
const STAGGER = fencer({ hipZ: -0.16, hipPitch: -0.16, pitch: -0.14, headPitch: -0.2, handRX: -0.5, handRY: 0.1, handRZ: 0.02, elbowR: 1, aimX: -0.8, aimY: 0.5, aimZ: 0.1, handLX: 0.42, handLY: 0.04, handLZ: 0.1, footRZ: 0.1, footLZ: -0.4 }); // prettier-ignore

/** Feet of somebody who goes: `turns` counts pairs of steps, `tread` the metres that a foot stays down, `down` its share of the pair. */
function gait(
  to: Pose,
  turns: number,
  tread: number,
  down: number,
  lift: number,
  kick: number,
  ahead: number,
): void {
  // prettier-ignore
  for (const k of [0, 1]) {
    const o = k ? P.footRX : P.footLX;
    let u = turns + k * 0.5;
    u -= floor(u);
    if (u < down) {
      const s = u / down;
      to[o + 2] = ahead - tread * s;
      // Heel first, off over the toes.
      to[o + 1] = 0.09 * lift * max(0, (s - 0.62) / 0.38) ** 2 * 4;
      to[o + 3] = -0.28 * lift * 2 * max(0, 1 - s * 5) + 0.75 * lift * 2 * max(0, (s - 0.6) / 0.4);
    } else {
      const s = (u - down) / (1 - down);
      const e = s * s * (3 - 2 * s);
      to[o + 2] = ahead - tread + tread * (e * 1.06 - 0.06 * sin(PI * s));
      to[o + 1] = lift * sin(PI * min(1, s * 1.05)) ** 0.8 * (1.1 - 0.5 * s) + 0.09 * lift * 4 * (1 - s) ** 3; // prettier-ignore
      to[o + 3] = kick * (1 - s) ** 1.2 * 1.1 + 0.75 * lift * 2 * (1 - s) ** 4 - 0.28 * lift * 2 * s ** 3;
    }
  }
}

export class Motion {
  readonly pose = pose();
  /** Pitch and roll of the three pieces of the braid. */
  readonly tail = new Float32Array(6);
  private readonly fast = new Float32Array(6);
  private readonly to = pose();
  yaw = 1.35;
  /** Towards the camera, metres. */
  z = 0;
  private lastX = 0;
  private lastY = 0;
  private vx = 0;
  private vy = 0;
  private wasP = 0;
  private swayV = 0;
  private stridden = 0;
  private breath = 0;
  private lead = 0;
  private fresh = true;

  constructor(readonly rig: Rig) {}
  /** Somewhere else at once. */
  jump(): void {
    this.fresh = true;
  }

  hero(h: HeroLike, x: number, y: number, dt: number, armed: boolean): void {
    const { to } = this;
    const t = h.t;
    let rate = 15;
    let yaw = h.dir * 1.3;
    let z = 0;
    const speed = abs(h.vx);
    this.breath += dt;
    const air = sin(this.breath * 1.7);
    switch (h.state) {
      case "stand": {
        to.set(STAND);
        to[P.pitch] = 0.012 * air;
        to[P.handLY] = to[P.handLY]! + 0.008 * air;
        to[P.headYaw] = 0.25 * sin(this.breath * 0.37) * clamp((t - 120) / 60);
        rate = 11;
        break;
      }
      case "step": {
        to.set(CAREFUL);
        gait(to, h.way / 1.0, 0.5, 0.5, 0.12, 0.35, 0.27);
        to[P.hipY] = to[P.hipY]! - 0.02 * cos((h.way / 1.0) * 4 * PI - PI * 0.5);
        to[P.yaw] = 0.09 * sin((h.way / 1.0) * 2 * PI);
        rate = 14;
        break;
      }
      case "leave":
      case "run": {
        const k = h.state === "leave" ? 0 : clamp((speed - 1) / 3.4);
        const long = 1.35 + 1.01 * k;
        const turns = (this.stridden += abs(x - this.lastX) / long);
        const a = turns * 2 * PI;
        to.set(k > 0.3 ? RUN : STAND);
        if (k <= 0.3) to[P.pitch] = 0.06;
        gait(
          to,
          turns,
          0.62 + 0.14 * k,
          0.5 - 0.18 * k,
          0.1 + 0.17 * k,
          0.5 + 0.9 * k,
          0.32 - 0.03 * k,
        );
        // Lowest in the middle of a tread.
        to[P.hipY] =
          -0.05 - 0.035 * k - (0.014 + 0.03 * k) * cos(2 * a - (0.5 - 0.18 * k) * 2 * PI);
        to[P.hipYaw] = 0.17 * k * cos(a);
        to[P.yaw] = -0.42 * k * cos(a);
        to[P.headYaw] = 0.25 * k * cos(a);
        to[P.roll] = 0.04 * sin(a);
        to[P.handRZ] = 0.06 + (0.1 + 0.26 * k) * cos(a);
        to[P.handRY] = -0.38 + 0.1 * k + 0.1 * k * abs(cos(a + 0.3));
        to[P.handLZ] = 0.3 - 0.07 * k * cos(a);
        to[P.handLY] = -0.28 + 0.03 * sin(2 * a);
        rate = t < 8 ? 16 : 40;
        break;
      }
      case "skid":
        to.set(SKID);
        rate = 17;
        break;
      case "turn":
        to.set(STAND);
        to[P.hipY] = -0.07;
        to[P.footLZ] = 0.02;
        to[P.footRZ] = -0.02;
        break;
      case "slide":
        to.set(SLIDE);
        rate = 18;
        break;
      case "crouch":
        to.set(CROUCH);
        to[P.pitch] = to[P.pitch]! + 0.02 * air;
        rate = 13;
        break;
      case "crawl": {
        to.set(CRAWL);
        const a = (h.way / 0.72) * 2 * PI;
        for (const [o, f, k] of [
          [P.handLX, P.footRX, 0],
          [P.handRX, P.footLX, PI],
        ] as const) {
          to[o + 2] = 0.4 + 0.18 * cos(a + k);
          to[o + 1] = to[o + 1]! + 0.07 * max(0, -sin(a + k));
          to[f + 2] = -0.6 + 0.15 * cos(a + k);
        }
        to[P.hipYaw] = 0.1 * cos(a);
        rate = 14;
        break;
      }
      case "wind":
        to.set(WIND);
        rate = 24;
        break;
      case "rise":
        to.set(t < 5 ? WIND : RISE);
        to[P.handLY] = t < 5 ? to[P.handLY]! : h.toY + BODY.reach - y;
        to[P.handRY] = t < 5 ? to[P.handRY]! : h.toY + BODY.reach - y;
        rate = 26;
        yaw = h.dir * 1.5;
        break;
      case "leap":
        if (speed > 4) {
          const k = t / 48;
          to.set(k < 0.28 ? LEAP_UP : k < 0.68 ? LEAP_MID : LEAP_DOWN);
          rate = k < 0.2 ? 22 : 8.5;
        } else if (speed > 1.5) {
          to.set(t < 26 ? LEAP_UP : LEAP_DOWN);
          rate = 13;
        } else {
          to.set(HOP);
          rate = 17;
        }
        break;
      case "fall":
        to.set(FALL);
        to[P.handLY] = to[P.handLY]! + 0.05 * sin(t * 0.4);
        to[P.handRY] = to[P.handRY]! + 0.05 * cos(t * 0.37);
        rate = 9;
        break;
      case "land":
        to.set(LAND);
        rate = 30;
        break;
      case "hard":
        to.set(HARD);
        rate = t < 26 ? 22 : 8;
        break;
      case "vault":
        this.vault(h, x, y);
        rate = 24;
        break;
      case "hang": {
        to.set(HANG);
        // Swings out, less and less.
        const s = 0.24 * exp(-t / 26) * cos(t * 0.13) + 0.015 * sin(this.breath * 1.3);
        to[P.hipZ] = -0.02 - s * 0.6;
        to[P.hipPitch] = 0.04 + s;
        for (const o of [P.footLX, P.footRX]) to[o + 2] = to[o + 2]! - s * 1.5;
        rate = 24;
        yaw = h.dir * 1.5;
        break;
      }
      case "pull":
        this.pull(h, x, y);
        rate = 26;
        yaw = h.dir * 1.45;
        break;
      case "lower":
        this.lower(h, x, y);
        rate = 24;
        yaw = h.dir * 1.45;
        break;
      case "climb": {
        to.set(CLIMB);
        const a = (h.way / 1.0) * 2 * PI;
        const s = sin(a);
        // One hand holds while the other reaches: what holds stays where it is in the ice.
        to[P.handLY] = 1.6 + 0.24 * s;
        to[P.handRY] = 1.6 - 0.24 * s;
        to[P.footLY] = 0.28 - 0.2 * s;
        to[P.footRY] = 0.28 + 0.2 * s;
        to[P.hipX] = 0.04 * s;
        to[P.roll] = -0.08 * s;
        yaw = PI * 0.93 * h.dir;
        z = 0.55;
        rate = 16;
        break;
      }
      case "swim": {
        to.set(SWIM);
        const a = this.breath * (speed > 0.4 ? 5 : 2.6);
        const c = cos(a);
        for (const [o, k] of [
          [P.handLX, 1],
          [P.handRX, -1],
        ] as const) {
          to[o] = k * (0.22 + 0.16 * (1 - c));
          to[o + 2] = 0.34 + 0.14 * c;
        }
        to[P.footLZ] = -0.45 + 0.2 * sin(a);
        to[P.footRZ] = -0.45 - 0.2 * sin(a);
        to[P.hipY] = 0.1 + 0.03 * sin(a);
        if (speed < 0.4) to[P.hipPitch] = 0.2;
        rate = 10;
        break;
      }
      case "rest":
        to.set(CROUCH);
        to[P.pitch] = 0.3 + 0.02 * air;
        to[P.headPitch] = -0.1;
        to[P.handRX] = -0.12;
        to[P.handRY] = -0.12 + 0.03 * sin(this.breath * 0.9);
        to[P.handRZ] = 0.46;
        rate = 5;
        break;
      case "melt":
        to.set(MELT);
        to[P.handLX] = to[P.handLX]! + 0.02 * sin(t * 0.09);
        to[P.handLY] = to[P.handLY]! + 0.03 * sin(t * 0.06);
        rate = 10;
        break;
      case "guard":
        to.set(t < 5 && this.fresh ? DRAWN : GUARD);
        to[P.hipY] = to[P.hipY]! + 0.012 * sin(this.breath * 4);
        to[P.handRY] = to[P.handRY]! + 0.012 * sin(this.breath * 3.1);
        rate = 18;
        yaw = h.dir * 1.42;
        break;
      case "advance":
      case "retreat": {
        to.set(GUARD);
        const k = t / DUEL.stepTicks;
        const s = h.state === "advance" ? 1 : -1;
        const lift = sin(PI * clamp(k)) * 0.07;
        to[s > 0 ? P.footRY : P.footLY] = lift;
        to[P.footRZ] = to[P.footRZ]! + s * 0.12 * sin(PI * clamp(k));
        to[P.footLZ] = to[P.footLZ]! - s * 0.12 * sin(PI * clamp(k));
        rate = 26;
        yaw = h.dir * 1.42;
        break;
      }
      case "thrust": {
        const { up, down } = DUEL.thrust;
        to.set(t < up - 4 ? LUNGE_BACK : t < up + down * 0.5 ? LUNGE : GUARD);
        rate = t < up - 4 ? 34 : t < up + down * 0.5 ? 46 : 16;
        yaw = h.dir * 1.46;
        break;
      }
      case "parry":
        to.set(t < 14 ? PARRY : GUARD);
        rate = t < 14 ? 44 : 18;
        yaw = h.dir * 1.42;
        break;
      case "hurt":
        to.set(HURT);
        rate = t < 8 ? 34 : 13;
        break;
      case "lost":
        to.set(t < 26 ? KNEEL : LIE);
        rate = t < 26 ? 10 : 7;
        break;
    }
    this.rig.sheathed = !armed;
    this.follow(x, y, yaw, z, rate, dt);
  }
  /** One step up: a hand on the edge, a foot on it, and on. */
  private vault(h: HeroLike, x: number, y: number): void {
    const { to } = this;
    const k = clamp(h.t / MOVE.vault);
    to.set(k > 0.7 ? RUN : CROUCH);
    const top = h.toY - y;
    const edge = abs(h.toX - x) - 0.34;
    to[P.hipY] = -0.16 - 0.2 * sin(PI * k);
    to[P.hipPitch] = 0.3 - 0.2 * k;
    to[P.pitch] = 0.4 - 0.2 * k;
    to[P.headPitch] = -0.35;
    // The foot in front is on top early, the other follows.
    const [a, b] = this.lead ? [P.footLX, P.footRX] : [P.footRX, P.footLX];
    const up = ease(k / 0.38);
    to[a + 1] = top * up + 0.12 * sin(PI * clamp(k / 0.38));
    to[a + 2] = edge + 0.2;
    to[a + 3] = 0;
    const low = h.fromY - y;
    const s = clamp((k - 0.42) / 0.5);
    to[b + 1] = low + (top - low) * ease(s) + 0.14 * sin(PI * s);
    to[b + 2] = -abs(x - h.fromX) * (1 - s) - 0.1 + 0.4 * s;
    to[b + 3] = 0.9 * (1 - s);
    if (k >= 1) this.lead = 1 - this.lead;
  }
  /** Hands on the edge while everything else comes up to it. */
  private pull(h: HeroLike, x: number, y: number): void {
    const { to } = this;
    const k = clamp(h.t / MOVE.pull);
    const top = h.toY - y;
    const reach = abs(h.toX - x);
    const edge = reach - 0.36;
    const free = ease((k - 0.62) / 0.3);
    const flat = ease(k / 0.5);
    to.set(k > 0.72 ? CROUCH : HANG);
    if (k <= 0.72) {
      to[P.hipY] = 0.16 - 0.3 * ease(k / 0.7);
      to[P.hipZ] = -0.04 - 0.14 * ease(k / 0.5);
      to[P.hipPitch] = 0.04 + 0.7 * ease((k - 0.2) / 0.5);
      to[P.pitch] = 0.4 * ease((k - 0.15) / 0.5);
      to[P.headPitch] = -0.35 - 0.3 * flat;
      const s = ease((k - 0.32) / 0.34);
      // A knee over the edge, then the foot.
      to[P.footRY] = 0.16 + (top + 0.02 - 0.16) * s;
      to[P.footRZ] = -0.1 + (edge + 0.2 + 0.1) * s + 0.0;
      to[P.footRP] = 1.15 * (1 - s);
      to[P.footLP] = 1.1;
      to[P.footLZ] = -0.05;
      to[P.footLY] = 0.1;
      to[P.knee] = 0.16 * s;
    } else {
      const s = ease((k - 0.72) / 0.28);
      to[P.hipY] = -0.4 + 0.36 * s;
      to[P.hipPitch] = 0.5 * (1 - s);
      to[P.pitch] = 0.45 - 0.35 * s;
      to[P.footRZ] = 0.16;
      to[P.footLZ] = -0.32 + 0.2 * s;
      to[P.footLY] = 0.18 * (1 - s);
      to[P.footLP] = 1 - s;
    }
    if (free < 1) {
      to[P.hold] = 1 - free;
      to[P.handLX] = 0.17;
      to[P.handRX] = -0.17;
      to[P.handLY] = to[P.handRY] = top + 0.02 + (-0.3 - top) * free;
      to[P.handLZ] = to[P.handRZ] = edge + 0.06 + (0.25 - edge) * free;
      to[P.elbowL] = to[P.elbowR] = 0.5 + 0.5 * flat;
    }
  }
  private lower(h: HeroLike, x: number, y: number): void {
    const { to } = this;
    const k = clamp(h.t / MOVE.lower);
    const top = h.toY + BODY.reach - y;
    const edge = 0.3 - abs(h.toX - x);
    to.set(k < 0.35 ? CROUCH : HANG);
    const s = ease(k / 0.35);
    if (k < 0.35) {
      to[P.hipY] = -0.5 * s;
      to[P.hipPitch] = 0.6 * s;
      to[P.footLZ] = -0.2;
      to[P.footLY] = -0.3 * s;
      to[P.footRZ] = 0.1;
    } else {
      const d = ease((k - 0.35) / 0.6);
      to[P.hipY] = -0.44 + 0.6 * d;
      to[P.hipZ] = -0.16 + 0.14 * d;
      to[P.hipPitch] = 0.6 * (1 - d);
    }
    to[P.hold] = ease(k / 0.25);
    to[P.handLX] = 0.17;
    to[P.handRX] = -0.17;
    to[P.handLY] = to[P.handRY] = top + 0.02;
    to[P.handLZ] = to[P.handRZ] = edge + 0.05;
  }

  foe(
    kind: FoeKind,
    f: { doing: Doing; t: number; long: number; dir: number; way: number; armed: boolean },
    x: number,
    y: number,
    dt: number,
  ): void {
    // prettier-ignore
    const { to } = this;
    let rate = 9;
    let yaw = f.dir * 1.42;
    this.breath += dt * 0.7;
    const chop = kind === "porter" || kind === "host";
    const walk = (): void => {
      const k = ((f.way / 0.7) % 1) * 2 * PI;
      to[P.footRZ] = to[P.footRZ]! + 0.14 * cos(k);
      to[P.footLZ] = to[P.footLZ]! - 0.14 * cos(k);
      to[P.footRY] = 0.05 * max(0, -sin(k));
      to[P.footLY] = 0.05 * max(0, sin(k));
      to[P.hipY] = to[P.hipY]! + 0.012 * cos(2 * k);
    };
    /** On skates: one leg pushes, long and slow, the body lies over it. */
    const glide = (): void => {
      const k = (f.way / 2.6) * 2 * PI;
      const l = sin(k);
      to[P.footRZ] = to[P.footRZ]! - 0.3 * max(0, l);
      to[P.footLZ] = to[P.footLZ]! - 0.34 * max(0, -l);
      to[P.footRY] = 0.16 * max(0, l);
      to[P.footLY] = 0.16 * max(0, -l);
      to[P.hipY] = to[P.hipY]! - 0.07;
      to[P.pitch] = to[P.pitch]! + 0.22;
      to[P.roll] = 0.1 * l;
      to[P.handLX] = 0.42;
      to[P.handLZ] = -0.3;
    };
    switch (f.doing) {
      case "asleep":
        to.set(AT_REST[kind] ?? AT_REST["page"]!);
        yaw = f.dir * 0.95;
        rate = 5;
        break;
      case "ready":
      case "come":
      case "back":
        to.set(kind === "pike" ? LEVEL : GUARD);
        if (kind === "skater") glide();
        else walk();
        break;
      case "wind": {
        to.set(chop ? RAISED : DRAWN_BACK);
        // The last moment before it falls is seen: it draws itself up.
        const s = clamp((f.t - f.long + 12) / 12);
        to[P.hipZ] = to[P.hipZ]! - 0.05 * s;
        to[P.handRY] = to[P.handRY]! + 0.06 * s;
        rate = 11;
        break;
      }
      case "strike":
        to.set(chop ? SWUNG : LUNGE);
        if (kind === "pike") to[P.handLZ] = 0.4;
        rate = 44;
        break;
      case "rest":
        to.set(f.t < 12 ? (chop ? SWUNG : LUNGE) : kind === "pike" ? LEVEL : GUARD);
        to[P.pitch] = to[P.pitch]! + 0.16;
        to[P.handRY] = to[P.handRY]! - 0.14;
        rate = 8;
        if (kind === "skater" && f.t >= 12) glide();
        break;
      case "open":
        to.set(STAGGER);
        to[P.roll] = 0.05 * sin(f.t * 0.3);
        rate = 18;
        break;
      case "reel":
        to.set(HURT);
        rate = 30;
        break;
      case "ward":
        to.set(PARRY);
        rate = 40;
        break;
      case "kneel":
      case "gone":
        to.set(KNEEL);
        yaw = f.dir * 1.2;
        rate = 5;
        break;
    }
    this.rig.sheathed = false;
    this.follow(x, y, yaw, 0, rate, dt);
  }

  private follow(x: number, y: number, yaw: number, z: number, rate: number, dt: number): void {
    if (this.fresh || abs(x - this.lastX) > 2) {
      this.fresh = false;
      this.pose.set(this.to);
      this.yaw = yaw;
      this.z = z;
      this.vx = this.vy = 0;
      this.fast.fill(0);
    } else mixPose(this.pose, this.to, 1 - exp(-rate * dt));
    // Turning goes by way of the camera, so that one sees her face.
    const d = yaw - this.yaw;
    this.yaw += max(-14 * dt, min(14 * dt, d * (1 - exp(-20 * dt))));
    if (abs(d) > 0.02) this.yaw += max(-1, min(1, d)) * min(abs(d), 3 * dt);
    this.z += (z - this.z) * (1 - exp(-9 * dt));
    if (dt <= 0) return;
    const vx = (x - this.lastX) / dt;
    const vy = (y - this.lastY) / dt;
    this.lastX = x;
    this.lastY = y;
    const smooth = 1 - exp(-22 * dt);
    const ax = (vx - this.vx) * smooth;
    this.vx += ax;
    this.vy += (vy - this.vy) * smooth;
    // What hangs is dragged along: the braid by speed and fall, the lantern by every change of pace.
    const ahead = this.vx * sin(this.yaw);
    const { tail, fast } = this;
    const head = this.pose[P.hipPitch]! + this.pose[P.pitch]! + this.pose[P.headPitch]!;
    const nod = (head - this.wasP) / dt;
    this.wasP = head;
    const want = max(-0.15, min(1.35, ahead * 0.15 - this.vy * 0.11)) - head * 0.75;
    for (let i = 0; i < 3; i++) {
      const goal = i === 0 ? want * 0.75 : want * 0.32;
      const o = i * 2;
      const stiff = 150 - i * 34;
      // Small steps, or a slow computer shakes it off.
      for (let n = 0; n < 2; n++) {
        const h = min(dt, 0.05) / 2;
        fast[o] = (fast[o]! + (stiff * (goal - tail[o]!) - nod * 1.5) * h) * exp(-(9 - i) * h);
        tail[o] = max(-0.5, min(1.9, tail[o]! + fast[o]! * h));
      }
      tail[o + 1] = 0.05 * sin(this.breath * 2.1 + i) + this.pose[P.yaw]! * 0.2;
    }
    const { rig } = this;
    const push = max(-3, min(3, ax * 9));
    this.swayV = (this.swayV + (-42 * rig.swayP + push * sin(this.yaw) * 8) * min(dt, 0.04)) * exp(-1.7 * dt); // prettier-ignore
    rig.swayP = max(-0.9, min(0.9, rig.swayP + this.swayV * min(dt, 0.04)));
    rig.swayR = 0.04 * sin(this.breath * 1.9);
  }
}
