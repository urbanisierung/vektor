/** Joy and anger, signs of the officials, and what people do in scenes. */
import { React, Sign } from "@vektor/football-wasm";
import { clamp, Hand, HAND, mix, noise, P, ramp } from "@vektor/people";
import { onHips, reach } from "./idle";
import { foot, handOut, swingArm, window } from "./limbs";
import type { Mover } from "./mover";

/** A wrist `out` from the middle on the hand's own side, the elbow's way, curl of the fingers and turn of the palm. */
function arm(
  me: Mover,
  i: number,
  w: number,
  out: number,
  y: number,
  z: number,
  ex: number,
  ey: number,
  ez: number,
  curl: number,
  twist = 0,
): void {
  if (w <= 0) return;
  handOut(me.pose, me.k, i, w, out, y, z, ex, ey, ez, curl);
  const o = P.hand + i * HAND + Hand.twist;
  me.pose[o] = mix(me.pose[o]!, twist, w);
}

/** The head turns to a place in model space. */
function look(me: Mover, w: number, x: number, y: number, z: number): void {
  if (w <= 0) return;
  me.gaze[0] = x;
  me.gaze[1] = y;
  me.gaze[2] = z;
  me.gazes = Math.min(1, w);
}

/** 1 for the hand this person likes better, mostly the right one. */
const favourite = (me: Mover): number => (me.habit[4]! < 0.25 ? 0 : 1);

export function celebrate(me: Mover): void {
  me.mood[1] = 1;
  const t = me.since;
  switch (me.variant) {
    case 0:
      return kneeSlide(me, t);
    case 1:
      return wings(me, t);
    case 2:
      return leap(me, t);
    case 3:
      return waveUp(me, t);
    case 4:
      return listen(me, t);
    default:
      return embrace(me, t);
  }
}

function kneeSlide(me: Mover, t: number): void {
  const { pose, k } = me;
  // Down on both knees, one a moment before the other; up again after four seconds, the right foot first.
  const down = ramp(0.68, 1.12, t);
  const rise = ramp(4.3, 5.0, t);
  const stand = ramp(4.8, 5.6, t);
  const back = window(t, 1.0, 1.7, 3.7, 4.4);
  // Arms swing back before the drop.
  const before = window(t, 0.4, 0.7, 0.75, 1.0);
  for (let i = 0; i < 2; i++) swingArm(pose, k, i, before, -0.6, 0.7, 0.3, 1.2);
  if (t > 0.72 && t < 5.6) {
    me.ownFeet = true;
    const rock = 0.012 * noise(me.time * 1.7, 31, me.seed);
    for (let i = 0; i < 2; i++) {
      const d = ramp(0.72 + i * 0.05, 1.1 + i * 0.07, t);
      const up = i ? rise : stand;
      const kneel = d * (1 - up);
      // Lifted on the way, so that the foot goes round and not through the grass.
      const air =
        window(t, 0.72, 0.9, 0.9, 1.12) +
        (i ? window(t, 4.3, 4.65, 4.65, 5.0) : window(t, 4.8, 5.2, 5.2, 5.6));
      const stepZ = i ? -0.3 * rise * (1 - stand) : 0;
      foot(
        pose,
        k,
        i,
        1,
        mix(0.11, 0.17, d * (1 - up)),
        0.105 - 0.02 * kneel + 0.12 * air,
        mix(stepZ, 0.4 + 0.03 * i, kneel),
        -2.75 * kneel,
        0.12,
        0.2,
      );
    }
    const hy = mix(mix(mix(0.906, 0.4, down), 0.62, rise), 0.906, stand);
    const hz = mix(mix(mix(0, 0.19, down), 0.02, rise), 0, stand);
    pose[P.hips] = rock * k;
    pose[P.hips + 1] = hy * k;
    pose[P.hips + 2] = hz * k;
  }
  const lean = window(t, 1.0, 1.8, 3.6, 4.4);
  pose[P.tilt]! +=
    0.2 * lean - 0.55 * window(t, 4.1, 4.6, 4.7, 5.4) - 0.2 * window(t, 0.55, 0.85, 0.9, 1.15);
  pose[P.spine]! += 0.3 * lean - 0.2 * window(t, 4.2, 4.7, 4.8, 5.5);
  pose[P.head]! += 0.2 * lean;
  const quiver = 0.025 * Math.sin(t * 9) * back;
  arm(me, 0, back, 0.6, 1.25 + quiver, -0.08, 0.3, -1, 0.3, 1.4, 1.1);
  arm(me, 1, window(t, 1.08, 1.8, 3.8, 4.5), 0.57, 1.31 - quiver, -0.14, 0.3, -1, 0.2, 1.4, 1.1);
  // A hand to the thigh to push up.
  arm(me, 1, window(t, 4.3, 4.6, 4.8, 5.2), 0.14, 0.88, -0.22, 1, 0.2, 0.4, 0.3);
  look(me, window(t, 0.9, 1.5, 4, 4.6), -2, 4.5, -9);
  me.attention = 1 - window(t, 0.3, 0.8, 5, 6);
  pose[P.jaw]! += 0.35 * back;
}

function wings(me: Mover, t: number): void {
  const { pose } = me;
  const w = ramp(0.1, 0.8, t) * ramp(6.6, 5.8, t);
  const bank = (0.16 * Math.sin(t * 2.3 + me.habit[1]!) + 0.09 * noise(t * 0.8, 32, me.seed)) * w;
  pose[P.tilt + 2]! += bank;
  pose[P.spine + 2]! += bank * 0.7;
  pose[P.spine]! += 0.08 * w;
  for (let i = 0; i < 2; i++) {
    const e = ramp(0.1 + i * 0.08, 0.75 + i * 0.1, t) * ramp(6.6, 5.8, t);
    const flap = 0.035 * Math.sin(t * 4.6 + i * 0.9);
    // The arm comes up from the side, not through the front.
    const rise = ramp(0, 0.7, e);
    arm(me, i, e, mix(0.42, 0.68, rise), 1.37 + flap + 0.02 * i, 0.02, 0.1, -0.5, 1, 0.15, -0.9);
  }
  look(me, w * 0.8, 3 * Math.sin(t * 0.9), 3.5, -10);
  me.attention = 1 - w;
  pose[P.jaw]! += 0.3 * w;
}

/** Height of a jump between `a` and `b`, metres. */
const jump = (t: number, a: number, b: number, high: number): number => {
  const p = (t - a) / (b - a);
  return p > 0 && p < 1 ? 4 * high * p * (1 - p) : 0;
};

function leap(me: Mover, t: number): void {
  const { pose, k } = me;
  const hop = jump(t, 0.55, 1.1, 0.42) + jump(t, 1.62, 2.15, 0.32);
  // Knees give before each jump and after each landing.
  const dip =
    window(t, 0.2, 0.45, 0.47, 0.62) +
    0.9 * window(t, 1.08, 1.22, 1.3, 1.52) +
    0.8 * window(t, 1.45, 1.55, 1.55, 1.68) +
    0.8 * window(t, 2.12, 2.26, 2.3, 2.7);
  const d = Math.min(1, dip);
  pose[P.hips + 1]! -= 0.17 * d * k;
  pose[P.hips + 2]! += 0.05 * d * k;
  pose[P.tilt]! -= 0.22 * d;
  pose[P.spine]! -= 0.18 * d;
  if (hop > 0) {
    me.hop = hop * k;
    me.ownFeet = true;
    const tuck = clamp(hop / 0.3);
    foot(pose, k, 0, 1, 0.13, 0.105 + 0.25 * tuck, 0.03 + 0.24 * tuck, -0.9 * tuck);
    foot(pose, k, 1, 1, 0.13, 0.105 + 0.08 * tuck, 0.01 + 0.05 * tuck, -0.55 * tuck);
    pose[P.hips + 1] = mix(pose[P.hips + 1]!, 0.906 * k, tuck);
    pose[P.spine]! += 0.2 * tuck;
  }
  // One fist: drawn low, then punched up, twice.
  const i = favourite(me);
  const up = window(t, 0.45, 0.75, 0.95, 1.3) + window(t, 1.55, 1.82, 2.0, 2.45);
  const draw = window(t, 0.05, 0.35, 0.45, 0.75) + window(t, 1.1, 1.35, 1.5, 1.8);
  arm(me, i, clamp(draw), 0.3, 0.98, 0.12, 0.7, -0.2, 1, 1.4);
  arm(me, i, clamp(up), 0.27, 1.86, -0.12, 1, -0.3, 0.1, 1.4);
  arm(me, 1 - i, clamp(draw + up), 0.36, 1.06, -0.1, 0.8, -0.4, 0.7, 1.3);
  // Then both fists shaken before the chest.
  const both = window(t, 2.5, 2.9, 5.4, 6.2);
  const beat = Math.sin(t * 11);
  for (let h = 0; h < 2; h++)
    arm(
      me,
      h,
      both,
      0.23,
      1.2 + 0.07 * beat * (h ? 1 : 0.8),
      -0.27 - 0.03 * beat,
      1,
      -0.8,
      0.3,
      1.4,
    );
  pose[P.tilt]! -= 0.12 * both;
  pose[P.spine]! -= (0.1 - 0.04 * beat) * both;
  look(me, window(t, 0.4, 0.9, 5.5, 6.3), 0, 2.6 - 1.2 * both, -7);
  me.attention = 1 - window(t, 0.1, 0.5, 5.8, 6.6);
  pose[P.jaw]! += 0.4 * window(t, 0.6, 1, 4.8, 5.5);
}

function waveUp(me: Mover, t: number): void {
  const { pose } = me;
  const w = window(t, 0.1, 0.8, 5.9, 6.8);
  // Palms up, from the chest to above the head, again and again.
  const s = Math.sin(t * 5.2 - 1.4);
  const high = ramp(-0.8, 0.8, s);
  for (let i = 0; i < 2; i++) {
    const late = ramp(-0.8, 0.8, Math.sin(t * 5.2 - 1.4 - 0.25 * i));
    arm(
      me,
      i,
      window(t, 0.1 + 0.07 * i, 0.8 + 0.07 * i, 5.9, 6.8),
      mix(0.55, 0.42, late),
      mix(1.22, 1.77, late),
      mix(-0.2, -0.08, late),
      1,
      -0.7,
      0.2,
      0.2,
      1.3,
    );
  }
  pose[P.spine]! += (0.03 + 0.09 * high) * w;
  pose[P.hips + 1]! -= 0.025 * (1 - high) * w * me.k;
  look(me, w, 2 * Math.sin(t * 1.1), 4, -9);
  me.attention = 1 - w;
  pose[P.jaw]! += 0.3 * w;
}

function listen(me: Mover, t: number): void {
  const { pose } = me;
  const i = favourite(me);
  const s = i ? 1 : -1;
  // The hand behind the ear, the head turned to hear.
  const ear = window(t, 0.2, 0.9, 2.8, 3.4);
  arm(me, i, ear, 0.17, 1.55, -0.0, 1, -0.25, -0.35, 0.35);
  arm(me, 1 - i, ear, 0.34, 0.98, 0.04, 0.6, 0, 1, 0.9);
  look(me, ear, -s * 8, 2.2, -5);
  pose[P.head + 2]! -= s * 0.16 * ear;
  pose[P.spine + 1]! -= s * 0.2 * ear;
  pose[P.tilt]! -= 0.12 * ear;
  // Then the whole flat hand towards them, twice.
  const point = window(t, 3.1, 3.6, 5.8, 6.6);
  const jab = window(t, 3.6, 3.78, 3.85, 4.1) + window(t, 4.3, 4.48, 4.55, 4.9);
  arm(me, i, point, 0.22, 1.5 + 0.03 * jab, -0.42 - 0.1 * jab, 0.7, -0.8, 0.2, 0.1);
  arm(me, 1 - i, point, 0.26, 0.92, -0.05, 0.4, 0, 1, 1.2);
  if (point > 0) look(me, Math.max(point, ear), 0, 3, -8);
  me.attention = 1 - window(t, 0.2, 0.6, 5.8, 6.6);
  pose[P.jaw]! += 0.3 * point;
}

function embrace(me: Mover, t: number): void {
  const { pose } = me;
  const w = window(t, 0.15, 0.85, 6, 6.8);
  const close = ramp(0.7, 1.4, t);
  // Wide open first, then round the other one; the free hand pats the back.
  const pat = Math.max(0, Math.sin(t * 9)) * window(t, 1.6, 2, 4.6, 5);
  arm(me, 0, w, mix(0.52, 0.1, close), 1.38, mix(-0.3, -0.5, close), 1, -0.45, 0.1, 0.2);
  arm(
    me,
    1,
    w,
    mix(0.55, 0.13, close),
    1.29,
    mix(-0.3, -0.43 + 0.07 * pat, close),
    1,
    -0.7,
    0.1,
    0.2,
  );
  pose[P.tilt]! -= 0.1 * w * close;
  pose[P.spine]! -= 0.06 * w * close;
  pose[P.head + 2]! += 0.2 * w * close;
  look(me, w, -0.45, 1.45, -0.9);
  me.attention = 1 - w;
}

export function react(me: Mover): void {
  const { pose } = me;
  const t = me.since;
  const e = ramp(0, 0.42, t);
  const late = ramp(0.06, 0.52, t);
  const i = favourite(me);
  const s = i ? 1 : -1;
  switch (me.variant) {
    case React.headInHands: {
      arm(me, i, e, 0.14, 1.69, 0.0, 1, -0.1, -0.55, 0.25);
      arm(me, 1 - i, late, 0.14, 1.675, 0.015, 1, -0.2, -0.55, 0.25);
      pose[P.spine]! += 0.08 * e - 0.2 * ramp(0.7, 1.3, t);
      pose[P.head]! += 0.15 * e - 0.3 * ramp(0.7, 1.3, t);
      me.mood[3] = e;
      break;
    }
    case React.handsOnHips: {
      onHips(me, e);
      pose[P.spine]! -= 0.1 * e;
      look(me, late, 0.25 * noise(t, 33, me.seed), 0, -1.3);
      me.mood[3] = 0.5 * e;
      break;
    }
    case React.appeal: {
      const quiver = 0.025 * Math.sin(t * 13) * ramp(0.4, 0.6, t);
      arm(me, i, e, 0.23 + quiver, 1.89, -0.08, 1, -0.2, 0.2, 0.1);
      arm(me, 1 - i, late * 0.6, 0.3, 1.0, -0.12, 0.6, 0, 1, 0.4);
      pose[P.spine]! += 0.07 * e;
      pose[P.spine + 2]! += s * 0.07 * e;
      pose[P.jaw]! += 0.3 * e;
      me.mood[2] = 0.6 * e;
      break;
    }
    case React.applause: {
      applaudWith(me, e, me.habit[5]! > 0.6);
      break;
    }
    case React.call: {
      const wave = Math.sin(t * 8.5);
      arm(me, i, e, 0.33 + 0.14 * wave, 1.84 - 0.03 * wave * wave, -0.1, 1, -0.3, 0.3, 0.15);
      pose[P.spine + 2]! += s * (0.08 + 0.02 * wave) * e;
      pose[P.jaw]! += 0.35 * e * (0.6 + 0.4 * Math.sin(t * 5));
      break;
    }
    case React.point: {
      const jab = window(t, 0.45, 0.6, 0.65, 0.85) + window(t, 1.0, 1.15, 1.2, 1.45);
      arm(me, i, e, 0.24 + 0.03 * jab, 1.4 + 0.02 * jab, -0.48 - 0.05 * jab, 0.5, -1, 0.3, 0.1);
      pose[P.spine + 1]! -= s * 0.14 * e;
      look(me, late * 0.7, s * 1.5, 1.4, -8);
      pose[P.jaw]! += 0.2 * jab;
      break;
    }
    case React.protest: {
      const up = window(t, 0, 0.35, 0.5, 0.9) + 0.5 * window(t, 0.95, 1.2, 1.3, 1.7);
      for (let h = 0; h < 2; h++)
        arm(
          me,
          h,
          h === i ? e : late,
          0.52 + 0.03 * h,
          1.1 + 0.1 * up + 0.02 * h,
          -0.2,
          0.55,
          -1,
          0.35,
          0.15,
          1.45,
        );
      pose[P.spine]! += 0.07 * e;
      pose[P.head]! -= 0.08 * e;
      pose[P.head + 2]! += s * 0.1 * window(t, 0.3, 0.7, 1.4, 1.9);
      pose[P.jaw]! += 0.3 * up;
      me.mood[2] = e;
      break;
    }
    case React.kneel: {
      onOneKnee(me, t);
      break;
    }
    case React.console: {
      const pat = Math.max(0, Math.sin(t * 8)) * window(t, 0.6, 0.8, 2, 2.4);
      arm(me, i, e, 0.1, 1.43 + 0.045 * pat, -0.52, 0.8, -1, 0.1, 0.3, -0.8);
      pose[P.spine]! -= 0.05 * e;
      pose[P.head + 2]! += s * 0.12 * e;
      look(me, late, s * 0.2, 1.4, -1);
      break;
    }
    case React.thumb: {
      const bob = window(t, 0.45, 0.6, 0.65, 0.85);
      arm(me, i, e, 0.27, 1.3 + 0.03 * bob, -0.36 - 0.04 * bob, 0.6, -1, 0.3, 1.4);
      pose[P.hand + i * HAND + Hand.thumb]! *= 1 - e;
      pose[P.head]! -= 0.1 * bob;
      break;
    }
  }
}

/** Down on the right knee with a hand on the grass; whoever still runs only hangs the head. */
function onOneKnee(me: Mover, t: number): void {
  const { pose, k } = me;
  const still = ramp(1.2, 0.4, me.speed);
  const e = ramp(0, 0.55, t) * still;
  look(me, ramp(0.2, 0.6, t), 0.2, 0, -1.2);
  pose[P.spine]! -= 0.2 * ramp(0, 0.5, t) * (1 - still);
  if (e <= 0) return;
  me.ownFeet = true;
  const air = window(t, 0, 0.25, 0.25, 0.55) * still;
  foot(pose, k, 0, 1, 0.14, 0.105 + 0.07 * air, -0.3 * e, 0, 0.15, 0.2);
  foot(pose, k, 1, 1, 0.13, 0.105 + 0.06 * e, 0.42 * e, -1.25 * e);
  pose[P.hips + 1] = mix(pose[P.hips + 1]!, 0.49 * k, e);
  pose[P.hips + 2] = mix(pose[P.hips + 2]!, 0.05 * k, e);
  pose[P.tilt]! -= 0.4 * e;
  pose[P.spine]! -= 0.55 * e;
  pose[P.spine + 1]! -= 0.15 * e;
  reach(me, 1, e, 0.27 * k, 0.12 * k, -0.33 * k, 0.6, 0.2, 1, 0.2);
  reach(me, 0, e, -0.14 * k, 0.62 * k, -0.27 * k, -1, 0.3, 0.3, 0.4);
}

export function signal(me: Mover): void {
  const { pose } = me;
  const t = me.since;
  const v = me.variant;
  const whistles =
    v === Sign.whistle || v === Sign.point || v === Sign.penalty || v === Sign.indirect;
  const blow = whistles ? window(t, 0, 0.16, 0.45, 0.62) : 0;
  if (whistles && t < 0.55) me.holds = 4;
  // The sign follows the whistle.
  const e = whistles ? ramp(0.45, 0.85, t) : ramp(0, 0.4, t);
  arm(me, 1, blow, 0.075, 1.5, -0.19, 1, -0.5, 0.1, 1);
  if (blow > 0) me.attention = 1 - 0.3 * blow;
  if (v === Sign.whistle) {
    pose[P.spine]! += 0.05 * blow;
    return;
  }
  me.attention = mix(me.attention, 0.25, e);
  switch (v) {
    case Sign.point:
      arm(me, 1, e, 0.26, 1.47, -0.51, 0.4, -1, 0.2, 0.1, -0.6);
      pose[P.spine + 1]! += 0.1 * e;
      break;
    case Sign.penalty:
      arm(me, 1, e, 0.2, 1.1, -0.45, 0.6, -0.5, 1, 0.1, -0.6);
      pose[P.spine]! -= 0.07 * e;
      look(me, e, 0, 0, -5);
      break;
    case Sign.indirect:
      arm(me, 1, e, 0.2, 2.02, -0.04, 1, 0, 0.3, 0.1);
      break;
    case Sign.advantage: {
      const sweep = window(t, 0.35, 0.6, 0.65, 0.95);
      for (let i = 0; i < 2; i++)
        arm(
          me,
          i,
          e,
          0.2,
          1.17 + 0.09 * sweep + 0.01 * i,
          -0.43 - 0.05 * sweep,
          0.7,
          -1,
          0.3,
          0.1,
          1.2,
        );
      pose[P.spine]! -= 0.08 * e;
      break;
    }
    case Sign.yellow:
    case Sign.red: {
      // To the pocket on the chest, then high up.
      const pocket = window(t, 0, 0.35, 0.5, 0.95);
      const high = ramp(0.55, 1.05, t);
      arm(me, 1, pocket, -0.055, 1.25, -0.18, 1, -0.7, 0, 0.9);
      arm(me, 1, high, 0.18, 2.0, -0.14, 1, -0.2, 0.2, 0.7);
      if (t > 0.45) me.holds = v === Sign.yellow ? 1 : 2;
      pose[P.head]! -= 0.2 * pocket;
      pose[P.spine]! += 0.05 * high;
      me.attention = 0.4;
      break;
    }
    case Sign.flagUp:
      me.holds = 3;
      arm(me, 1, e, 0.21, 2.01, -0.04, 1, 0, 0.3, 1.3);
      arm(me, 0, e, 0.22, 0.86, 0.0, 0.3, 0, 1, 0.5);
      pose[P.spine]! += 0.02 * e;
      break;
    case Sign.flagAlong:
      me.holds = 3;
      arm(me, 1, e, 0.29, 1.39, -0.5, 0.5, -1, 0.2, 1.3);
      arm(me, 0, e, 0.22, 0.86, 0.0, 0.3, 0, 1, 0.5);
      break;
    case Sign.flagAcross:
      // Both hands, the flag level over the head.
      me.holds = 3;
      arm(me, 1, e, 0.33, 1.83, -0.08, 1, -0.2, 0, 1.3);
      arm(me, 0, ramp(0.1, 0.55, t), 0.33, 1.83, -0.08, 1, -0.2, 0, 1.3);
      break;
  }
}

export function walkOut(me: Mover): void {
  const { pose, k, gait } = me;
  const walk = ramp(0.15, 1, me.speed);
  for (let i = 0; i < 2; i++) {
    const swing = gait.swing(i) * walk;
    swingArm(
      pose,
      k,
      i,
      1,
      -0.06 + (0.3 + 0.14 * me.habit[6]!) * swing,
      0.24 + 0.14 * swing,
      0.11 + 0.04 * me.habit[3]!,
      0.55,
    );
  }
  pose[P.spine]! += 0.03;
  look(
    me,
    1,
    0.8 * noise(me.time * 0.2, 41, me.seed),
    1.6 + 0.3 * noise(me.time * 0.3, 42, me.seed),
    -9,
  );
}

export function lineUp(me: Mover): void {
  const { pose } = me;
  const t = me.since;
  pose[P.spine]! += 0.035;
  pose[P.hips]! += 0.012 * noise(me.time * 0.25, 43, me.seed) * me.k;
  pose[P.spine + 2]! += 0.012 * noise(me.time * 0.4, 44, me.seed);
  if (me.variant === 1) {
    // Arms along the neighbours' shoulders, one a little before the other.
    for (let i = 0; i < 2; i++) {
      const e = ramp(0.1 + 0.25 * i, 0.9 + 0.25 * i, t);
      arm(me, i, e, 0.63, 1.45 - 0.035 * i, 0.07 + 0.045 * i, 0.1, -0.35, 1, 0.35);
    }
  } else {
    const e = ramp(0, 0.7, t);
    const i = favourite(me);
    arm(me, i, e, 0.035, 0.95, 0.17, 1, 0.1, 0.45, 0.9);
    arm(me, 1 - i, e, 0.075, 0.975, 0.16, 1, 0.1, 0.45, 0.6);
    pose[P.spine]! += 0.015 * e;
  }
  look(me, 1, 0.5 * noise(me.time * 0.15, 45, me.seed), 1.7, -10);
}

export function shake(me: Mover): void {
  const { pose, k, meet, hands } = me;
  const left = me.meetIn > 90 ? 9 : me.meetIn;
  const e = ramp(0.65, 0.05, left) * ramp(-1.15, -0.75, left);
  const pump = 0.028 * Math.sin(left * 19) * window(-left, 0.05, 0.2, 0.55, 0.75);
  // The wrist stops short of where the palms meet, on the way from the shoulder.
  const dx = 0.17 * k - meet[0]!;
  const dy = 1.15 * k - meet[1]!;
  const dz = -meet[2]!;
  const d = 0.085 / Math.max(Math.hypot(dx, dy, dz), 0.1);
  hands[4] = meet[0]! + dx * d;
  hands[5] = meet[1]! + dy * d + pump;
  hands[6] = meet[2]! + dz * d;
  hands[7] = e;
  arm(me, 1, e, 0.16, 1.1, -0.4, 0.7, -1, 0.5, 0.6);
  pose[P.spine]! -= 0.09 * e;
  pose[P.spine + 1]! += 0.1 * e;
  pose[P.head]! -= 0.07 * window(-left, 0, 0.2, 0.35, 0.6);
  look(me, 1, meet[0]!, 1.58 * k, meet[2]! - 0.5);
}

/** Claps before the chest or over the head, in an own rhythm. */
function applaudWith(me: Mover, w: number, high: boolean): void {
  const { pose } = me;
  const beat = me.time * (2.3 + 1.1 * me.habit[6]!) + me.habit[7]!;
  // Apart slowly, together fast.
  const open = Math.abs(Math.sin(Math.PI * beat)) ** 0.7;
  const out = 0.025 + (high ? 0.11 : 0.085) * open;
  for (let i = 0; i < 2; i++) {
    if (high) arm(me, i, w, out, 1.86 + 0.01 * i, -0.13, 1, -0.3, 0, 0.1);
    else
      arm(
        me,
        i,
        w,
        out,
        1.25 + 0.03 * me.habit[2]! + (i ? 0.012 : -0.012),
        -0.31,
        1,
        -0.7,
        0.3,
        0.1,
      );
  }
  pose[P.spine]! += (high ? 0.07 : 0.02) * w - 0.015 * open * w;
}

export function applaud(me: Mover): void {
  const t = me.since;
  applaudWith(me, ramp(me.habit[1]! * 0.3, 0.45 + me.habit[1]! * 0.4, t), me.habit[5]! > 0.65);
  look(me, 0.8, 4 * noise(me.time * 0.25, 46, me.seed), 4, -12);
}

export function lift(me: Mover): void {
  const { pose, k, meet, hands } = me;
  const e = ramp(0, 0.6, me.since);
  const high = ramp(1.25 * k, 1.85 * k, meet[1]!);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    hands[i * 4] = meet[0]! + s * 0.14;
    hands[i * 4 + 1] = meet[1]! - 0.05;
    hands[i * 4 + 2] = meet[2]!;
    hands[i * 4 + 3] = e;
    arm(
      me,
      i,
      e,
      0.2,
      mix(1.05, 1.82, high),
      mix(-0.34, -0.16, high),
      1,
      mix(-0.7, -0.2, high),
      0.1,
      1,
    );
  }
  pose[P.spine]! += (0.12 * high - 0.1 * (1 - high)) * e;
  pose[P.tilt]! += 0.04 * high * e;
  pose[P.jaw]! += 0.45 * high;
  me.mood[1] = e;
  look(me, e, meet[0]!, meet[1]! + 0.1, meet[2]! - 0.15);
}

export function toss(me: Mover): void {
  const { pose } = me;
  const t = me.since;
  // Seconds since the coin left the thumb.
  const gone = me.meetIn > 90 ? t - 1 : -me.meetIn;
  const out = ramp(0, 0.55, t) * ramp(2.4, 1.7, gone);
  const flick = window(gone, -0.1, 0.03, 0.12, 0.4);
  arm(me, 1, out, 0.14, 1.1 + 0.09 * flick, -0.33 - 0.02 * flick, 0.8, -0.8, 0.5, 1.2, 0.2);
  pose[P.hand + HAND + Hand.thumb] = mix(
    pose[P.hand + HAND + Hand.thumb]!,
    mix(1, 0, ramp(-0.04, 0.04, gone)),
    out,
  );
  // Up and down with the coin.
  const fly = clamp(gone / 1.1);
  look(me, ramp(0, 0.4, t), 0.05, 1.1 + 6 * fly * (1 - fly) - ramp(1, 1.3, gone), -0.55);
  pose[P.spine]! +=
    0.07 * window(gone, 0.05, 0.4, 0.6, 1.0) - 0.06 * window(gone, 1.1, 1.4, 2, 2.5);
}
