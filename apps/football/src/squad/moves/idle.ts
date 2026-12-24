/** Who has nothing to do: weight from leg to leg, hands on the hips when they are out of breath, shirts pulled straight, all in their own time. */
import { Act } from "@vektor/football-wasm";
import { clamp, Hand, HAND, mix, noise, P, ramp } from "@vektor/people";
import { StageAct } from "../../part";
import { handOut, window } from "./limbs";
import type { Mover } from "./mover";

/** In these the weight still goes from leg to leg. */
const STANDS: ReadonlySet<number> = new Set([
  Act.move,
  Act.signal,
  Act.react,
  StageAct.lineUp,
  StageAct.applaud,
]);

/** A number 0..1 that looks like chance, the same for the same `n`. */
function chance(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function idle(me: Mover): void {
  const calm = STANDS.has(me.act) && me.speed < 0.55;
  me.calm =
    me.fresh && calm ? 1 : Math.max(0, calm ? me.calm + me.dt : Math.min(me.calm, 1) - me.dt * 3);
  const w = ramp(0, 1, me.calm) * clamp(1 - 1.6 * me.gait.guard);
  if (w <= 0) return;
  const { pose, k, time, seed, habit, tired } = me;

  // The weight goes to one leg, stays there, and goes back in its own time.
  const side = clamp(noise(time * (0.13 + 0.09 * habit[1]!), 21, seed) * 3.5, -1, 1);
  pose[P.hips]! += 0.04 * side * k * w;
  pose[P.hips + 1]! -= 0.008 * Math.abs(side) * k * w;
  pose[P.tilt + 2]! += 0.055 * side * w;
  pose[P.spine + 2]! -= 0.075 * side * w;
  pose[P.tilt + 1]! += 0.09 * noise(time * 0.11, 22, seed) * w;
  pose[P.spine]! += 0.025 * noise(time * 0.27, 23, seed) * w;
  pose[P.spine + 2]! += 0.018 * noise(time * 0.41, 24, seed) * w;

  if (me.act !== Act.move) return;

  // One habit at most in every stretch of a few seconds.
  const every = 6.2 + 3 * habit[2]!;
  const at = time + habit[7]! * 40;
  const slot = Math.floor(at / every);
  const n = seed * 1.37 + slot * 7.71;
  const r = chance(n);
  const pick = Math.floor(chance(n + 3.1) * 6);
  const t = at - slot * every;
  // In open play near the ball only small things.
  const free = me.phase === 1 ? ramp(23, 27, me.far) : 1;
  const bent = r < 0.65 ? ramp(0.72, 0.78, tired) : 0;
  const hips = r < 0.7 ? ramp(0.38, 0.45, tired) * (1 - bent) : 0;
  const small = (1 - bent) * (1 - hips);
  const big = 3.6 + 2.2 * chance(n + 5.3);
  const from = chance(n + 9.7) * (every - big);
  const long = window(t, from, from + 0.8, from + big - 0.7, from + big) * w * free;
  if (bent > 0) onKnees(me, long * bent);
  if (hips > 0) onHips(me, long * hips);
  if (small <= 0) return;

  const dur = 2.1 + 1.1 * chance(n + 4.4);
  const begin = chance(n + 8.8) * (every - dur);
  const u = t - begin;
  const e = window(u, 0, 0.55, dur - 0.55, dur) * w * small;
  if (e <= 0) return;
  // Which hand does it.
  const i = chance(n + 1.9) < 0.3 + 0.4 * habit[4]! ? 0 : 1;
  const o = P.hand + i * HAND;
  if (pick === 1) {
    // Wipes the brow with the forearm, once across.
    const over = ramp(0.55, dur - 0.6, u);
    handOut(pose, k, i, e, mix(0.14, -0.06, over), 1.585, -0.17, 1, -0.5, -0.5, 0.3);
    pose[o + Hand.twist]! *= 1 - e;
    pose[P.head]! -= 0.12 * e;
    me.attention *= 1 - 0.75 * e;
  } else if (pick === 2) {
    // Pulls up the other sleeve.
    const tug = window(u, 0.7, 0.95, 1.05, 1.4) + 0.6 * window(u, 1.45, 1.6, 1.65, 1.9);
    handOut(pose, k, i, e, -0.215, 1.18 + 0.07 * tug, -0.12, 1, -0.7, -0.1, 1.1);
    handOut(pose, k, 1 - i, e * 0.7, 0.21, 0.92, -0.1, 0.5, -0.1, 1, 0.5);
    pose[P.spine + 1]! += (i ? 0.12 : -0.12) * e;
  } else if (pick === 3) {
    // Straightens the shirt with both hands.
    const tug = window(u, 0.6, 0.85, 0.95, 1.3) + window(u, 1.35, 1.55, 1.6, 1.9);
    for (let h = 0; h < 2; h++)
      handOut(pose, k, h, e, 0.11 + 0.015 * h, 1.06 - 0.09 * tug, -0.19, 1, 0.1, 0.25, 1.3);
    pose[P.head]! -= 0.28 * e;
    me.attention *= 1 - 0.7 * e;
  } else if (pick === 4 && tired < 0.6) {
    // Claps twice to wake the others.
    const beat = window(u, 0.6, 0.72, 0.74, 0.92) + window(u, 0.96, 1.08, 1.1, 1.3);
    const c = window(u, 0, 0.45, 1.4, 1.9) * w * small;
    for (let h = 0; h < 2; h++) {
      handOut(pose, k, h, c, 0.14 - 0.11 * beat, 1.23 + 0.015 * h, -0.3, 1, -0.6, 0.3, 0.15);
      pose[P.hand + h * HAND + Hand.twist]! *= 1 - c;
    }
  } else if (pick === 5) {
    // Scratches the neck.
    const rub = Math.sin(u * 17) * window(u, 0.6, 0.8, dur - 0.8, dur - 0.55);
    handOut(pose, k, i, e, 0.09 + 0.012 * rub, 1.47 + 0.012 * rub, 0.07, 0.7, 0.1, -1, 0.6);
    pose[P.head]! -= 0.14 * e;
    pose[P.head + 2]! += (i ? 0.12 : -0.12) * e;
    me.attention *= 1 - 0.5 * e;
  }
}

/** Hands on the hips, elbows out. */
export function onHips(me: Mover, w: number): void {
  if (w <= 0) return;
  const { pose, k } = me;
  for (let i = 0; i < 2; i++) {
    const own = 0.012 * (me.habit[5 + i]! - 0.5);
    handOut(pose, k, i, w, 0.195, 1.05 + own * 2, 0.015 + own, 1, 0.05, 0.3, 0.45);
    pose[P.hand + i * HAND + Hand.twist]! *= 1 - w;
  }
  pose[P.spine]! += 0.03 * w;
}

/** Bent over, leaning on the knees. */
function onKnees(me: Mover, w: number): void {
  if (w <= 0) return;
  const { pose, k } = me;
  pose[P.hips + 1]! -= 0.14 * k * w;
  pose[P.hips + 2]! += 0.17 * k * w;
  pose[P.tilt]! -= 0.76 * w;
  pose[P.spine]! -= 0.4 * w;
  const blow = 0.035 * Math.sin(me.time * 5);
  pose[P.spine]! += blow * w;
  for (let i = 0; i < 2; i++) {
    const f = me.gait.feet[i]!;
    AT[0] = f.x;
    AT[1] = f.y;
    AT[2] = f.z;
    me.toModel(AT, FOOTAT);
    const s = i ? 1 : -1;
    reach(me, i, w, FOOTAT[0]! * 1.05, 0.52 * k, FOOTAT[2]! * 0.5 - 0.05 * k, s, 0.1, 0.25, 0.55);
    pose[P.hand + i * HAND + Hand.twist]! *= 1 - w;
  }
  // Looks at the grass, now and then up.
  const down = w * ramp(-0.1, 0.2, noise(me.time * 0.5, 25, me.seed));
  me.gaze[0] = 0;
  me.gaze[1] = 0.2;
  me.gaze[2] = -2;
  me.gazes = down;
}

/**
 * A wrist at a place in model space, written as if the trunk were upright, so that it blends like any hand: the bend of the
 * trunk (forward and back only) is taken out again.
 */
export function reach(
  me: Mover,
  i: number,
  w: number,
  x: number,
  y: number,
  z: number,
  ex: number,
  ey: number,
  ez: number,
  curl: number,
): void {
  const { pose, k } = me;
  const tilt = pose[P.tilt]!;
  // Breathing bends the tired further after this.
  const all = tilt + pose[P.spine]! - 0.12 * ramp(0.4, 0.9, me.tired);
  const half = (tilt + all) / 2;
  // Where the chest is: hips, then the two parts of the back.
  const cy = pose[P.hips + 1]! + (0.11 * Math.cos(tilt) + 0.15 * Math.cos(half)) * k;
  const cz = pose[P.hips + 2]! + (0.11 * Math.sin(tilt) + 0.15 * Math.sin(half)) * k;
  const dy = y - cy;
  const dz = z - cz;
  const c = Math.cos(all);
  const s = Math.sin(all);
  const o = P.hand + i * HAND;
  const upY = 1.178 * k + dy * c + dz * s;
  const upZ = dz * c - dy * s;
  pose[o] = mix(pose[o]!, x - pose[P.hips]!, w);
  pose[o + 1] = mix(pose[o + 1]!, upY, w);
  pose[o + 2] = mix(pose[o + 2]!, upZ, w);
  pose[o + 3] = mix(pose[o + 3]!, ex, w);
  pose[o + 4] = mix(pose[o + 4]!, ey * c + ez * s, w);
  pose[o + 5] = mix(pose[o + 5]!, ez * c - ey * s, w);
  pose[o + Hand.curl] = mix(pose[o + Hand.curl]!, curl, w);
}

const AT = new Float32Array(3);
const FOOTAT = new Float32Array(3);
