/** The keeper's hands, and everybody's at a throw-in. */
import { clamp, FOOT, Foot, Hand, HAND, mix, noise, P, ramp } from "@vektor/people";
import { foot, handOut, sideOf } from "./limbs";
import type { Mover } from "./mover";

/** From the hips to a ball in outstretched hands. */
const REACH = 1.02;
/** Height about which a diving body turns. */
const PIVOT = 0.9;
/** Seconds of a whole dive. */
const DIVE = 1.33;
/** Fields of `Mover.keeping`. */
const enum K {
  contact,
  across,
  x,
  y,
  z,
  side,
  seen,
  at,
  /** Where the wrists had to be in the last frame of a dive or catch: xyz and how surely, left then right. */
  hands,
  /** Picture time of the last frame of a catch. */
  grabbed = 16,
}

/** Up and down again: 0 at 0 and 1, 1 in the middle. */
const hill = (x: number): number => (x > 0 && x < 1 ? 4 * x * (1 - x) : 0);

/** Puts a wrist at a place in model space; metres. */
function put(me: Mover, i: number, w: number, x: number, y: number, z: number): void {
  if (w <= 0) return;
  const o = i * 4;
  me.hands[o] = x;
  me.hands[o + 1] = Math.max(0.06, y);
  me.hands[o + 2] = z;
  me.hands[o + 3] = w;
}

/** Where the elbow points and how the fingers are. */
function fingers(
  me: Mover,
  i: number,
  w: number,
  ex: number,
  ey: number,
  ez: number,
  curl: number,
): void {
  const o = P.hand + i * HAND;
  const { pose } = me;
  pose[o + Hand.elbow] = mix(pose[o + Hand.elbow]!, sideOf(i) * ex, w);
  pose[o + Hand.elbow + 1] = mix(pose[o + Hand.elbow + 1]!, ey, w);
  pose[o + Hand.elbow + 2] = mix(pose[o + Hand.elbow + 2]!, ez, w);
  pose[o + Hand.curl] = mix(pose[o + Hand.curl]!, curl, w);
  pose[o + Hand.thumb] = mix(pose[o + Hand.thumb]!, curl * 0.6, w);
  pose[o + Hand.spread] = mix(pose[o + Hand.spread]!, curl < 0.5 ? 0.7 : 0, w);
}

/**
 * The ball held before the body, `drop` metres lower and `out` further ahead than at the chest. Written upright,
 * so that it goes with the trunk.
 */
function cradle(me: Mover, w: number, drop: number, out: number): void {
  const { pose, k } = me;
  for (let i = 0; i < 2; i++) {
    handOut(pose, k, i, w, 0.125, 1.15 - drop + 0.012 * i, -0.215 - out, 0.7, -1, 0.35, 0.3);
    const o = P.hand + i * HAND;
    pose[o + Hand.twist] = mix(pose[o + Hand.twist]!, -0.15, w);
    pose[o + Hand.flex] = mix(pose[o + Hand.flex]!, 0.25, w);
    pose[o + Hand.spread] = mix(pose[o + Hand.spread]!, 0.6, w);
  }
}

/** A foot of a diving body: from a place on the grass (`w` 0) to a place beside its own hips (`w` 1). */
function leg(
  me: Mover,
  i: number,
  roll: number,
  hx: number,
  hy: number,
  gx: number,
  gy: number,
  gz: number,
  w: number,
  ox: number,
  oy: number,
  oz: number,
  pitch: number,
): void {
  const { pose, k } = me;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const p = PIVOT * k;
  // Hips and the grass place in the body's own axes.
  const bx = hx * c + (hy - p) * s;
  const by = -hx * s + (hy - p) * c + p;
  const fx = gx * k * c + (gy * k - p) * s;
  const fy = -gx * k * s + (gy * k - p) * c + p;
  const o = P.foot + i * FOOT;
  pose[o] = mix(fx, bx + ox * k, w);
  pose[o + 1] = mix(fy, by + oy * k, w);
  pose[o + 2] = mix(gz * k, oz * k, w);
  // An ankle never goes into the grass.
  const under = 0.075 * k - (pose[o]! * s + (pose[o + 1]! - p) * c + p);
  if (under > 0) {
    pose[o] = pose[o]! + under * s;
    pose[o + 1] = pose[o + 1]! + under * c;
  }
  // On the grass the sole is flat, whatever the body does.
  pose[o + Foot.roll] = -roll * (1 - w);
  pose[o + Foot.pitch] = pitch;
  pose[o + Foot.yaw] = -sideOf(i) * 0.14;
  pose[o + Foot.toe] = 0;
  pose[o + Foot.knee] = 0.18;
}

/** The body of a dive at second `t`; `hugs`: the ball is at the chest already, the arms are not this one's business. */
function diving(me: Mover, t: number, hugs: boolean): void {
  const { pose, k, keeping } = me;
  const s = keeping[K.side]!;
  const n = s > 0 ? 1 : 0;
  const f = 1 - n;
  const T = keeping[K.contact]!;
  const bx = keeping[K.x]!;
  const by = clamp(keeping[K.y]!, 0.12, 2.45);
  const bz = keeping[K.z]!;
  const flight = ramp(0.5, 1.5, Math.abs(keeping[K.across]!));
  const low = ramp(0.75, 0.35, by);
  const lean = mix(mix(1.46, 0.55, ramp(1.2, 2.4, by)), 1.52, low);
  const hyc = clamp(by - REACH * k * Math.cos(lean), 0.23 * k, 1.3 * k);
  const hxc = clamp(bx - s * REACH * k * Math.sin(lean), -1.25, 1.25);
  const ground = 0.175 * k;
  const land = T + Math.sqrt(Math.max(0, hyc - ground) / 4.9);
  const rise = clamp(land + 0.08, 0.76, 0.9);

  // Push off, fly, fall.
  const load = ramp(0, 0.45 * T, t) * (1 - ramp(0.45 * T, 0.85 * T, t));
  const go = ramp(0.28 * T, T, t);
  const after = Math.max(0, t - T);
  let roll = mix(0.28 * ramp(0, 0.6 * T, t), lean, go);
  let hx = mix(s * 0.12 * ramp(0, 0.6 * T, t), hxc, go);
  let hy = mix((0.905 - 0.25 * load) * k, hyc, go) + 0.07 * flight * hill(go);
  if (after > 0) {
    hy = Math.max(ground, hyc - 1.2 * after * after - 3.9 * after * after * ramp(0, 0.12, after));
    roll = mix(lean, 1.4, ramp(0, Math.max(0.14, land - T), after));
    hx = hxc + s * 0.22 * ramp(0, 0.45, after);
  }
  // Up over the knee.
  const knee = ramp(rise, rise + 0.26, t);
  const stand = ramp(rise + 0.2, DIVE - 0.01, t);
  roll = mix(mix(roll, 0.3, knee), 0, stand);
  hy = mix(mix(hy, 0.53 * k, knee), 0.905 * k, stand);
  hx = mix(mix(hx, hx * 0.45, knee), 0, stand);

  const angle = -s * roll;
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const p = PIVOT * k;
  me.ownFeet = true;
  me.tip.y = PIVOT;
  me.tip.roll = angle;
  pose[P.hips] = hx * c + (hy - p) * sn;
  pose[P.hips + 1] = -hx * sn + (hy - p) * c + p;
  pose[P.hips + 2] = 0.1 * load * k;

  const lies = ramp(T, land + 0.12, t) * (1 - knee);
  const curl = ramp(land - 0.15, land + 0.14, t);
  // The near foot steps out and pushes; the other one goes first.
  const step = ramp(0, 0.4 * T, t);
  const nearOff = ramp(0.55 * T, T, t) * (1 - knee);
  const farOff = ramp(0.35 * T, 0.8 * T, t) * (1 - ramp(rise, rise + 0.18, t));
  const nx = mix(mix(s * (0.14 + 0.22 * step), s * 0.2, knee), s * 0.13, stand);
  const fx = mix(mix(-s * 0.14, -s * 0.24, knee), -s * 0.13, stand);
  // Near knee on the grass while getting up: its ankle lies behind.
  const down = knee * (1 - stand);
  leg(
    me,
    n,
    angle,
    hx,
    hy,
    nx,
    0.105 + 0.07 * hill(clamp(t / (0.4 * T))) + 0.03 * down,
    0.45 * down,
    nearOff,
    s * mix(0.1, 0.06, curl),
    mix(-0.77, -0.46, curl),
    mix(0.04, 0.3, curl),
    mix(-0.5 * go, -0.95, down) * (1 - stand),
  );
  leg(
    me,
    f,
    angle,
    hx,
    hy,
    fx,
    0.105 + 0.12 * hill(clamp((t - rise) / 0.3)),
    mix(-0.04 * step, -0.22, down),
    farOff,
    -s * mix(0.13, 0.08, curl),
    mix(-0.66, -0.33, curl),
    mix(0.2, 0.04, curl),
    -0.6 * go * (1 - knee),
  );

  // Trunk and head: crouched before, stretched in the air, a little curled on the grass, head off the ground.
  const air = go * (1 - knee);
  pose[P.tilt] = pose[P.tilt]! - 0.4 * load - 0.3 * curl * (1 - knee) - 0.45 * down;
  pose[P.spine] =
    pose[P.spine]! - 0.25 * load - 0.25 * curl * (1 - knee) - 0.2 * down + 0.1 * air * (1 - lies);
  pose[P.spine + 2] = pose[P.spine + 2]! + s * 0.12 * lies;
  pose[P.head + 2] = pose[P.head + 2]! + s * (0.3 * lies + 0.12 * air);
  pose[P.head + 1] = pose[P.head + 1]! - s * 0.3 * air * (1 - curl);
  me.attention = 1 - 0.8 * ramp(0, T, t) * (1 - stand);
  me.mood[0] = 1 - 0.6 * knee;
  if (hugs) return;

  // Arms: swing back, then over the head, the lower one staying long on the grass.
  const swing = load * flight;
  const up = ramp(0.25 * T, 0.85 * T, t) * (1 - ramp(rise - 0.14, rise + 0.1, t));
  for (let i = 0; i < 2; i++) {
    handOut(pose, k, i, swing, 0.34, 0.92, -0.14, 0.6, -0.3, 1, 0.3);
    if (i === n) handOut(pose, k, i, up, 0.14, 1.88, -0.1, 1, 0, 0.3, 0.2);
    else handOut(pose, k, i, up, -0.02, 1.8, -0.26, 1, 0.1, 0.2, 0.2);
    // On the way up they come before the chest.
    handOut(
      pose,
      k,
      i,
      ramp(rise - 0.08, rise + 0.16, t) * (1 - stand),
      0.2,
      1.05,
      -0.3,
      0.8,
      -0.5,
      0.6,
      0.45,
    );
  }
  const reach = ramp(0.3 * T, T, t) * (1 - ramp(T + 0.08, T + 0.32, t));
  const ux = s * Math.sin(lean);
  const uy = Math.cos(lean);
  const vx = -s * uy;
  const vy = Math.abs(ux);
  // One hand behind the ball, the other over it.
  put(me, n, reach, bx - ux * 0.13 - vx * 0.07, by - uy * 0.13 - vy * 0.07, bz - 0.01);
  put(me, f, reach, bx - ux * 0.09 + vx * 0.13, by - uy * 0.09 + vy * 0.13, bz + 0.01);
  fingers(me, n, reach, 0.5, -0.3, 1, 0.2);
  fingers(me, f, reach, 0.5, 0.3, 1, 0.25);
  // The near hand props them up.
  const prop = ramp(rise - 0.1, rise + 0.04, t) * (1 - ramp(rise + 0.14, rise + 0.34, t));
  put(me, n, prop, hx + s * 0.42, 0.075, -0.24);
}

function remember(me: Mover): void {
  for (let n = 0; n < 8; n++) me.keeping[K.hands + n] = me.hands[n]!;
}

/** The hands leave where they took the ball, not all at once. */
function letGo(me: Mover): void {
  const { keeping, time, since } = me;
  if (since >= 0.25) return;
  const dived = Math.abs(time - since - keeping[K.seen]!) < 0.15;
  if (!dived && Math.abs(time - since - keeping[K.grabbed]!) >= 0.15) return;
  const w = 1 - ramp(0, 0.25, since);
  for (let i = 0; i < 2; i++) {
    const o = K.hands + i * 4;
    put(me, i, keeping[o + 3]! * w, keeping[o]!, keeping[o + 1]!, keeping[o + 2]!);
  }
}

export function dive(me: Mover): void {
  const { keeping } = me;
  if (me.own === 0) {
    keeping[K.side] = me.variant ? 1 : -1;
    keeping[K.across] = me.meet[0]!;
    keeping[K.contact] = clamp(me.meetIn < 5 ? me.since + me.meetIn : 0.3, 0.12, 0.6);
    keeping[K.x] = me.meet[0]!;
    keeping[K.y] = me.meet[1]!;
    keeping[K.z] = me.meet[2]!;
  }
  // The place to meet moves against the body as long as it travels.
  if (me.meetIn > -0.02 && me.meetIn < 5) {
    keeping[K.x] = me.meet[0]!;
    keeping[K.y] = me.meet[1]!;
    keeping[K.z] = me.meet[2]!;
  }
  keeping[K.seen] = me.time;
  keeping[K.at] = me.since;
  diving(me, me.since, false);
  remember(me);
}

export function grab(me: Mover): void {
  const { pose, k, meet, keeping } = me;
  const t = me.since;
  const T = clamp(me.meetIn < 5 ? t + me.meetIn : 0.1, 0.08, 0.28);
  const y = clamp(meet[1]!, 0.12, 2.35);
  const x = clamp(meet[0]!, -0.55, 0.55);
  const z = clamp(meet[2]!, -0.45, 0.1);
  const low = ramp(1.05, 0.2, y);
  const high = ramp(1.5, 2.1, y);
  const set = ramp(0, T, t);
  const back = ramp(T + 0.02, 0.33, t);
  const down = low * set * (1 - 0.35 * back);
  const side = x / 0.55;
  me.sink = (0.47 * down + 0.05 * set * (1 - high) - 0.02 * high * set) * k;
  pose[P.hips + 2] = pose[P.hips + 2]! + 0.17 * down * k;
  pose[P.hips] = pose[P.hips]! + 0.09 * side * set * (1 - back) * k;
  pose[P.tilt] = pose[P.tilt]! - 0.55 * down + 0.04 * high * set;
  pose[P.spine] =
    pose[P.spine]! - 0.55 * down - 0.12 * set * (1 - high) * (1 - low) + 0.14 * high * set;
  pose[P.tilt + 2] = pose[P.tilt + 2]! - 0.12 * side * set * (1 - back);
  // Where they come to rest: the chest, a little lower over a scooped ball.
  cradle(me, ramp(T, T + 0.16, t), 0.08 * low, 0.02 * low);
  const reach = ramp(0, T, t) * (1 - ramp(T + 0.02, T + 0.17, t));
  const apart = 0.13 - 0.015 * high;
  for (let i = 0; i < 2; i++) {
    const sd = sideOf(i);
    put(me, i, reach, x + sd * apart, y - 0.09 * high + 0.07 * low, z + 0.06 + 0.02 * low);
    fingers(me, i, reach, mix(0.8, 0.35, low), mix(-0.8, -0.2, low), mix(0.5, 1, low), 0.2);
    const o = P.hand + i * HAND;
    pose[o + Hand.flex] = pose[o + Hand.flex]! - 0.4 * high * reach;
  }
  me.attention = 1;
  me.mood[0] = 0.5;
  keeping[K.grabbed] = me.time;
  remember(me);
}

export function hold(me: Mover): void {
  const { pose, keeping, time, k } = me;
  const since = me.since;
  const gone = time - since - keeping[K.seen]!;
  const dived = gone > -0.15 && gone < 0.15;
  const lay = (dived || me.variant === 1) && since < 1;
  me.carry[3] = 1;
  letGo(me);
  if (lay) {
    if (!dived) {
      keeping[K.side] = me.habit[5]! > 0.5 ? 1 : -1;
      keeping[K.contact] = 0.3;
      keeping[K.across] = 2;
      keeping[K.x] = keeping[K.side]! * 0.5;
      keeping[K.y] = 0.4;
    }
    const from = dived ? keeping[K.at]! : 0.62;
    const t = mix(from, DIVE, since);
    diving(me, t, true);
    // Hugged with both arms, the elbows round it.
    cradle(me, dived ? ramp(0, 0.16, since) : 1, 0, -0.01);
    return;
  }
  cradle(me, 1, 0, 0);
  // Upright and easy, the eyes up the pitch.
  pose[P.spine] = pose[P.spine]! + 0.03;
  const sway = noise(time * 0.7, 3, me.seed);
  pose[P.tilt + 2] = pose[P.tilt + 2]! + 0.025 * sway;
  pose[P.spine + 1] = pose[P.spine + 1]! + 0.12 * noise(time * 0.45, 5, me.seed);
  me.attention = 0.1;
  me.gaze[0] = 14 * noise(time * 0.55, 7, me.seed) + 5 * noise(time * 1.3, 9, me.seed);
  me.gaze[1] = 1.3 * k;
  me.gaze[2] = -12;
  me.gazes = 1;
}

export function punch(me: Mover): void {
  const { pose, k, meet } = me;
  const t = me.since;
  const T = clamp(me.meetIn < 5 ? t + me.meetIn : 0.25, 0.14, 0.42);
  const x = clamp(meet[0]!, -0.6, 0.6);
  const y = clamp(meet[1]!, 0.9, 2.75);
  const z = clamp(meet[2]!, -0.55, 0.1);
  const jump = clamp(y - 2.05, 0, 0.62);
  const high = ramp(0, 0.2, jump);
  // Up and down again in the air, the top at the ball.
  const air = Math.sqrt((2 * Math.max(jump, 0.001)) / 9.8);
  const off = Math.max(0.05, T - air);
  const landing = T + air;
  const u = (t - T) / (T - off);
  const d = (t - T) / air;
  const flies = high > 0 && t > off && t < landing;
  const hop = flies ? jump * (1 - (t < T ? u * u : d * d)) : 0;
  const crouch = ramp(0, off, t) * (1 - ramp(off, off + 0.08, t));
  const give = ramp(landing - 0.05, landing + 0.07, t) * (1 - ramp(landing + 0.07, 0.7, t));
  me.sink = (0.2 * crouch + 0.17 * give) * high * k;
  pose[P.tilt] = pose[P.tilt]! - 0.2 * (crouch + give) * high;
  const wind = ramp(0, T * 0.6, t) * (1 - ramp(T * 0.6, T, t));
  const hit = ramp(T * 0.55, T, t);
  const past = ramp(T, T + 0.14, t);
  const rest = 1 - ramp(T + 0.16, 0.68, t);
  // One fist out to the side, both in front of the face.
  const two = ramp(0.34, 0.2, Math.abs(x));
  const lead = x >= 0 ? 1 : 0;
  pose[P.spine] = pose[P.spine]! + (0.18 * wind - 0.22 * past) * rest;
  pose[P.spine + 1] =
    pose[P.spine + 1]! + (lead ? 1 : -1) * (1 - two) * (-0.25 * wind + 0.25 * past) * rest;
  pose[P.tilt + 2] = pose[P.tilt + 2]! - (x / 0.6) * 0.18 * hit * rest;
  if (high > 0) {
    me.ownFeet = flies;
    me.hop = hop;
    if (flies) {
      const tuck = hill(clamp((t - off) / (landing - off)));
      pose[P.hips + 1] = pose[P.hips + 1]! - 0.012 * k;
      for (let i = 0; i < 2; i++) {
        // The knee on the far side comes up.
        const raised = i === lead ? 0 : 1;
        foot(
          pose,
          k,
          i,
          1,
          0.13,
          0.11 + (0.07 + 0.3 * raised) * tuck,
          0.1 * tuck - 0.1 * raised * tuck,
          -0.6 * tuck,
          0.14,
          0.2,
        );
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    const sd = sideOf(i);
    const punches = i === lead ? 1 : two;
    // Fists cocked by the shoulder.
    handOut(
      pose,
      k,
      i,
      ramp(0, T * 0.55, t) * rest,
      0.19,
      1.36 + 0.05 * punches,
      -0.16,
      1,
      -0.6,
      0.3,
      1,
    );
    if (punches < 1)
      handOut(pose, k, i, hit * rest * (1 - punches), 0.4, 1.25, -0.22, 0.7, -0.5, 1, 0.5);
    const w = punches * hit * (1 - ramp(T + 0.14, T + 0.36, t));
    const tx = x + sd * 0.06 * two;
    put(me, i, w, tx, y - 0.14 + 0.16 * past, z + 0.11 - 0.22 * past);
    fingers(me, i, w, 1, -0.3, 0.4, 1);
  }
  me.mood[0] = 0.8 * rest;
}

export function throwOut(me: Mover): void {
  const { pose, k } = me;
  const t = me.since;
  const T = me.meetIn < 5 ? t + me.meetIn : 0.367;
  const take = 1 - ramp(0.04, 0.16, t);
  const back = ramp(0.04, T - 0.13, t);
  const over = ramp(T - 0.16, T, t);
  const down = ramp(T, T + 0.16, t);
  const rest = 1 - ramp(T + 0.14, 0.66, t);
  cradle(me, take, 0, 0);
  const right = (1 - take) * rest;
  // The right arm: down past the hip and back, up and over, across to the left.
  let x = mix(0.3, 0.42, back);
  let y = mix(1.15, 1.5, back);
  let z = mix(-0.18, 0.4, back);
  x = mix(x, 0.3, over);
  y = mix(y, 1.93, over) + 0.1 * hill(over);
  z = mix(z, -0.2, over);
  x = mix(x, -0.12, down);
  y = mix(y, 0.98, down);
  z = mix(z, -0.34, down);
  handOut(pose, k, 1, right, x, y, z, 1, mix(-0.6, 0.1, back), mix(0.6, -0.1, over), 0.25);
  pose[P.hand + HAND + Hand.flex] = -0.35 * back * (1 - over) + 0.5 * down * rest;
  // The left one shows the way and then makes room.
  const aim = back * (1 - over);
  handOut(pose, k, 0, aim, 0.2, 1.42, -0.5, 0.8, -0.6, 0.4, 0.2);
  handOut(pose, k, 0, over * rest, 0.34, 1.02, 0.08, 0.8, -0.2, 1, 0.45);
  const coil = back * (1 - over);
  pose[P.tilt + 1] = pose[P.tilt + 1]! + (-0.3 * coil + 0.14 * down * rest);
  pose[P.spine + 1] = pose[P.spine + 1]! + (-0.4 * coil + 0.3 * down * rest);
  pose[P.spine] = pose[P.spine]! + 0.14 * coil - 0.32 * down * rest;
  pose[P.tilt] = pose[P.tilt]! - 0.16 * down * rest;
  pose[P.spine + 2] = pose[P.spine + 2]! + 0.18 * over * rest;
  me.sink = (0.06 * coil + 0.05 * down * rest) * k;
  pose[P.hips + 2] = pose[P.hips + 2]! + (0.07 * coil - 0.1 * over * rest) * k;
  if (t < T) {
    me.carry[3] = 1;
    me.carryHand = t < 0.09 ? 0 : 2;
  }
  me.mood[0] = 0.6 * rest;
}

export function throwIn(me: Mover): void {
  const { pose, k } = me;
  const t = me.since;
  const T = me.meetIn < 5 ? t + me.meetIn : 0.367;
  const back = ramp(0, T - 0.14, t);
  const over = ramp(T - 0.15, T + 0.02, t);
  const down = ramp(T, T + 0.15, t);
  const rest = 1 - ramp(T + 0.14, 0.66, t);
  // Up over the head, behind it, over it, and after the ball.
  const up = ramp(0, 0.16, t);
  let y = mix(1.2, 1.78, up);
  let z = mix(-0.22, 0.17, back);
  z = mix(z, -0.27, over);
  y = mix(y, 1.93, over);
  z = mix(z, -0.46, down);
  y = mix(y, 1.3, down);
  for (let i = 0; i < 2; i++) {
    const ball = (t < T ? 1 : 0) + down;
    handOut(
      pose,
      k,
      i,
      rest,
      0.11 + 0.05 * clamp(ball - 1),
      y,
      z,
      1,
      mix(-0.4, 0.3, up),
      mix(0.3, -0.5, up) + 0.6 * down,
      0.25,
    );
    const o = P.hand + i * HAND;
    pose[o + Hand.twist] = mix(pose[o + Hand.twist]!, -0.1, rest);
    pose[o + Hand.flex] = (-0.45 * back * (1 - over) + 0.35 * down) * rest;
    pose[o + Hand.spread] = 0.7 * rest;
  }
  // The back bends like a bow and lets go.
  const bow = back * (1 - over);
  pose[P.tilt] = pose[P.tilt]! + 0.14 * bow - 0.2 * down * rest;
  pose[P.spine] = pose[P.spine]! + 0.34 * bow - 0.36 * down * rest;
  pose[P.hips + 2] = pose[P.hips + 2]! + (-0.09 * bow + 0.04 * down * rest) * k;
  me.sink = 0.06 * bow * k;
  pose[P.head] = pose[P.head]! - 0.18 * bow;
  if (t < T) me.carry[3] = 1;
  me.mood[0] = 0.5 * rest;
}
