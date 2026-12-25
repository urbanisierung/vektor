/** Off the ground for the ball, and what the chest does with it: headers, traps, and the body in tricks. */
import { Part, Trick } from "@vektor/football-wasm";
import { clamp, mix, P, ramp } from "@vektor/people";
import { foot, handOut, window } from "./limbs";
import type { Mover } from "./mover";

/** Height of the forehead of somebody who stands, for a body of 1.7 m. */
const BROW = 1.63;
const FALLS = 9.81;

/** Variant 0 standing, 1 with a leap, 2 diving; how high decides the ball. */
export function head(me: Mover): void {
  const { pose, k, meet, since: t } = me;
  const whole = t + me.meetIn;
  // The forehead behind the ball, against the way it will go.
  const speed = Math.hypot(me.aim[0]!, me.aim[2]!);
  const s = Math.sin(me.yaw);
  const c = Math.cos(me.yaw);
  const dx = speed > 0.5 ? (c * me.aim[0]! - s * me.aim[2]!) / speed : 0;
  const dz = speed > 0.5 ? (s * me.aim[0]! + c * me.aim[2]!) / speed : -1;
  const at = window(t, whole - 0.13, whole, whole + 0.02, whole + 0.24);
  me.brow[0] = meet[0]! - dx * 0.115;
  me.brow[1] = meet[1]! + 0.015;
  me.brow[2] = meet[2]! - dz * 0.115;
  me.brow[3] = at;

  // Arched back before, snapping forward with the ball.
  const arch = window(t, 0, whole - 0.05, whole - 0.05, whole + 0.03);
  const snap = window(t, whole - 0.05, whole + 0.05, whole + 0.1, whole + 0.36);
  const turn = clamp(Math.atan2(-dx, -dz), -1.1, 1.1);
  pose[P.tilt]! += 0.12 * arch - 0.06 * snap;
  pose[P.spine]! += 0.34 * arch - 0.42 * snap;
  pose[P.head]! += 0.22 * arch - 0.4 * snap;
  pose[P.spine + 1]! += turn * (0.5 * snap - 0.15 * arch);
  pose[P.head + 1]! += turn * 0.6 * snap;
  me.attention = 1 - 0.75 * window(t, whole - 0.04, whole + 0.02, whole + 0.08, whole + 0.3);
  me.mood[0] = 1;
  if (me.variant === 2) {
    dives(me, t, whole);
    return;
  }
  for (let i = 0; i < 2; i++) {
    const w = window(t, 0, whole * 0.7, whole + 0.12, whole + 0.36);
    handOut(pose, k, i, w * arch, 0.46, 1.32, -0.16, 1, -0.2, 0.7, 0.8);
    handOut(pose, k, i, w * (1 - arch), 0.42, 1.12, 0.12, 1, 0.1, 0.9, 0.9);
  }

  const high = clamp(meet[1]! - BROW * k + 0.03, 0, 1.05);
  if (high < 0.05) return;
  // Up as fast as there is time, down as fast as one falls.
  const fall = Math.sqrt((2 * high) / FALLS);
  const from = Math.max(0.02, whole - fall);
  let hop = 0;
  if (t < whole) hop = t < from ? 0 : high * (1 - ((whole - t) / (whole - from)) ** 2);
  else hop = Math.max(0, high - 0.5 * FALLS * (t - whole) ** 2);
  pose[P.tilt]! -= 0.1 * window(t, 0, from, from, whole);
  if (hop <= 0.015 && !(t > from && t < whole)) {
    if (t > whole && t - me.dt < whole + fall) me.gait.land(3.4 * fall * FALLS * 0.3);
    return;
  }
  me.ownFeet = true;
  me.hop = hop;
  const up = ramp(0, 0.22, hop);
  const lead = me.habit[2]! > 0.5 ? 1 : 0;
  // One knee up, the other leg trails; both come down together.
  const down = ramp(whole, whole + fall, t);
  foot(
    pose,
    k,
    lead,
    1,
    0.12,
    mix(0.12, mix(0.42, 0.14, down), up),
    mix(0, mix(-0.12, 0.02, down), up),
    -0.55 * up,
  );
  foot(
    pose,
    k,
    1 - lead,
    1,
    0.12,
    mix(0.12, mix(0.24, 0.12, down), up),
    mix(0.05, mix(0.36, 0.06, down), up),
    -0.9 * up * (1 - 0.6 * down),
  );
  pose[P.hips + 1] = 0.905 * k;
}

/** Flat through the air, down on hands and chest, and up over a knee. */
function dives(me: Mover, t: number, whole: number): void {
  const { pose, k, meet, tip } = me;
  const lies = whole + 0.34;
  const flat = ramp(0, whole, t);
  const rise = ramp(lies + 0.16, lies + 0.8, t);
  const e = flat * (1 - rise);
  me.ownFeet = e > 0.02;
  if (!me.ownFeet) return;
  tip.pitch = -1.42 * e;
  tip.y = 0.95;
  const height =
    t < whole
      ? mix(0, meet[1]! - 0.93, flat)
      : mix(meet[1]! - 0.93, -0.76, clamp((t - whole) / (lies - whole)) ** 1.9);
  me.hop = height * (1 - rise);
  // Up over the knees.
  pose[P.hips + 1] = (0.918 - 0.3 * Math.sin(Math.PI * rise)) * k;
  pose[P.head]! += 0.7 * e;
  for (let i = 0; i < 2; i++) {
    const soft = ramp(whole, lies, t);
    foot(pose, k, i, 1, 0.13, mix(0.105, 0.2 + 0.1 * i, e), mix(0, 0.12 + 0.12 * i, e), -1.1 * e);
    handOut(
      pose,
      k,
      i,
      e,
      mix(0.36, 0.3, soft),
      mix(1.35, 1.42, soft),
      mix(-0.12, -0.24, soft),
      1,
      -0.3,
      0.6,
      0.3,
    );
  }
}

/** Traps with the chest; feet and thighs are led by `Kick`. */
export function trap(me: Mover): void {
  const { pose, k, meet, since: t } = me;
  const whole = t + me.meetIn;
  if (me.part !== Part.chest) {
    // Arms out for balance, the weight on the other leg.
    const w = window(t, 0, whole, whole + 0.05, whole + 0.3);
    for (let i = 0; i < 2; i++) handOut(pose, k, i, 0.6 * w, 0.44, 1.05, -0.08, 1, -0.3, 0.6, 0.4);
    const side = me.part === Part.leftFoot ? 1 : -1;
    pose[P.tilt + 2]! -= 0.07 * side * w;
    pose[P.hips]! += 0.03 * side * k * w;
    return;
  }
  const w = window(t, Math.min(0, whole - 0.2), whole, whole + 0.05, whole + 0.32);
  const gives = ramp(whole, whole + 0.12, t);
  pose[P.tilt]! += (0.2 - 0.14 * gives) * w;
  pose[P.spine]! += (0.26 - 0.42 * gives) * w;
  // A low ball takes the knees, not only the back.
  me.sink = (0.05 + clamp(1.22 - meet[1]!, 0, 0.26)) * w * k;
  for (let i = 0; i < 2; i++) handOut(pose, k, i, w, 0.55, 1.12, 0.1, 1, -0.1, 0.8, 0.4);
  // The breastbone goes under the ball.
  me.chest[0] = meet[0]!;
  me.chest[1] = meet[1]! - 0.03;
  me.chest[2] = meet[2]! + 0.12;
  me.chest[3] = w * (1 - gives);
}

/** The body tells the lie, the foot does the trick (see `Kick`). */
export function trick(me: Mover): void {
  const { pose, k, since: t } = me;
  const w = window(t, 0, 0.12, 0.2, 0.36);
  const side = me.kick.trickSide();
  pose[P.hips + 1]! -= 0.05 * w * k;
  if (me.variant === Trick.stepOver || me.variant === Trick.feint) {
    // Leans the way it does not go.
    pose[P.tilt + 2]! -= 0.2 * side * w;
    pose[P.spine + 1]! -= 0.4 * side * w;
    pose[P.hips]! += 0.07 * side * w * k;
  } else if (me.variant === Trick.dragBack) pose[P.tilt]! += 0.12 * w;
  for (let i = 0; i < 2; i++)
    handOut(
      pose,
      k,
      i,
      0.7 * w,
      0.5,
      1.12,
      i === (side > 0 ? 1 : 0) ? 0.05 : -0.16,
      1,
      -0.3,
      0.6,
      0.35,
    );
}
