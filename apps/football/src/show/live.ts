/** The television picture made for playing, and the two cameras that look along the pitch. */
import { Body, Match, NONE, Now, Phase } from "@vektor/football-wasm";
import type { Places, View } from "../part";
import { createShot, ease, look, person, project, type Shot, yawTo } from "./shot";

export interface Live {
  readonly shot: Shot;
  /** yaw for the stick */
  readonly yaw: number;
  /** `lead`: person the player leads or NONE. `screen`: css height of the picture in px. */
  update(
    dt: number,
    floats: Float32Array,
    words: Uint32Array,
    view: View,
    places: Places,
    aspect: number,
    screen: number,
    cut: boolean,
  ): void;
}

const LINE = 52.5;
/** Hardest the aim is pushed, m/s². */
const PUSH = 120;
/** Seconds a ball that was put elsewhere is followed by gliding. */
const GLIDE = 0.6;
/** Screens lower than this, css px, are phones. */
const SMALL = 520;
/** Height of a player that phones are framed for, css px; a little above the 45 that must be. */
const TALL = 48;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const beyond = (v: number, limit: number): number =>
  v > limit ? v - limit : v < -limit ? v + limit : 0;
/** Which way along x a team attacks. */
const attacks = (team: number, half: number): number => ((team ^ half) & 1 ? -1 : 1);

export function createLive(): Live {
  const shot = createShot();
  // aim and its speed; what the guard and the springs work on
  const aim = new Float32Array(3);
  const speed = new Float32Array(3);
  // height of the picture in metres, possession, anchor x z, heading, fov of the low cameras, end z
  const soft = new Float32Array(7);
  const softSpeed = new Float32Array(7);
  const PICTURE = 0;
  const HELD = 1;
  const AX = 2;
  const AZ = 3;
  const HEAD = 4;
  const FOV = 5;
  const SIDE = 6;
  const ball = new Float32Array(3);
  const shown = new Float32Array(3);
  // eye, aim, fov: what was last shown, and what is left of a glide
  const last = new Float32Array(7);
  const left = new Float32Array(7);
  let gliding = GLIDE;
  let clock = 0;
  let yaw = 0;
  let kind: View["kind"] | "" = "";
  // the end that the end camera stands at, sign of x
  let ends = 0;
  let subject = NONE;

  const put = (i: number, to: number): void => {
    soft[i] = to;
    softSpeed[i] = 0;
  };

  /** A spring that never pushes harder than `push` nor runs faster than `top`. */
  function steer(i: number, to: number, w: number, push: number, top: number, dt: number): void {
    let rest = Math.min(dt, 0.1);
    while (rest > 1e-6) {
      const h = Math.min(rest, 1 / 240);
      rest -= h;
      const a = clamp(w * w * (to - soft[i]!) - 2 * w * softSpeed[i]!, -push, push);
      softSpeed[i] = clamp(softSpeed[i]! + a * h, -top, top);
      soft[i] = soft[i]! + softSpeed[i]! * h;
    }
  }

  function television(
    dt: number,
    f: Float32Array,
    w: Uint32Array,
    view: View,
    places: Places,
    aspect: number,
    screen: number,
    snap: boolean,
  ): void {
    const bx = ball[0]!;
    const by = ball[1]!;
    const bz = ball[2]!;
    const vx = f[Match.vel]!;
    const vy = f[Match.vel + 1]!;
    const vz = f[Match.vel + 2]!;
    const phase = w[Now.phase]!;
    const half = w[Now.half]!;
    const touched = w[Now.last]!;
    const wide = view.kind === "wide";
    const small = !wide && screen < SMALL;

    const held = touched < 22 ? attacks(touched < 11 ? 0 : 1, half) : 0;
    if (snap) put(HELD, held);
    else ease(soft, softSpeed, HELD, held, 2.5, dt);

    const z = view.zoom;
    let want = z < 0.5 ? 30 - 20 * z : 20 - 12 * (z - 0.5);
    if (wide) want *= 1.7;
    want *=
      1 +
      0.15 * clamp((Math.hypot(vx, vz) - 10) / 20, 0, 1) +
      0.25 * clamp((by - 3) / 10, 0, 1) -
      0.1 * clamp((Math.abs(bx) - 30) / 15, 0, 1);
    if (snap) put(PICTURE, want);
    else ease(soft, softSpeed, PICTURE, want, 1.2, dt);
    const tall = small ? (1.8 * screen) / TALL : 1e3;
    const picture = Math.min(soft[PICTURE]!, tall);

    // nearer on phones, along the line from the gantry that nothing stands on
    const near = small ? 0.75 : 1;
    const lift = 1 + 0.7 * (view.height - 0.5);
    let ey = places.gantry[1] * near * lift * (wide ? 1.35 : 1);
    // lower than the gantry are its floor and the heads of the stand: the camera comes down along the same line
    const ez = places.gantry[2] * near * Math.min(1, lift);
    if (ez <= places.free.z) ey = clamp(ey, 0.6, places.free.roof - 0.1);

    const halfHigh = picture / 2;
    const halfAcross = halfHigh * aspect;
    let tx =
      bx +
      clamp(vx * 0.35, -0.4 * halfAcross, 0.4 * halfAcross) +
      soft[HELD]! * Math.min(5, 0.25 * halfAcross);
    let tz = (bz + clamp(vz * 0.35, -5, 5)) * 0.75;
    const ty = 0.5 + Math.max(0, by - 2) * 0.4;
    const spotKick = phase === Phase.penalty || phase === Phase.shootout;
    if (phase === Phase.corner || phase === Phase.freeKick || spotKick) {
      const side = attacks(w[Now.taking]!, half);
      const sx = f[Match.spot]!;
      if (phase !== Phase.freeKick || sx * side > 15) {
        const goal = phase === Phase.freeKick ? side : Math.sign(sx);
        tx = (sx + goal * (LINE - 11)) / 2;
        tz = f[Match.spot + 2]! / 2;
      }
    }
    tx = clamp(tx, -LINE, LINE);

    if (snap) {
      aim[0] = tx;
      aim[1] = ty;
      aim[2] = tz;
      speed.fill(0);
    }

    // the guard works on where the ball and the aim will be in a moment
    const soon = 0.2;
    const px = bx + vx * soon;
    const py = Math.max(0.1, by + vy * soon - 4.9 * soon * soon);
    const pz = bz + vz * soon;
    let rest = Math.min(dt, 0.1);
    while (rest > 1e-6) {
      const h = Math.min(rest, 1 / 240);
      rest -= h;
      const dy = ey - aim[1]!;
      const dz = ez - aim[2]!;
      const far = Math.hypot(dy, dz);
      const se = dy / far;
      const ce = dz / far;
      // the picture is narrower in metres where the ball is nearer than the aim
      const depth = clamp((far - (pz - aim[2]!) * ce) / far, 0.5, 1.2);
      const overX = beyond(px - aim[0]! - speed[0]! * soon, 0.6 * halfAcross * depth);
      const up = (py - aim[1]! - speed[1]! * soon) * ce - (pz - aim[2]! - speed[2]! * soon) * se;
      const overUp = beyond(up, 0.6 * halfHigh * depth);
      let ax = 16 * (tx - aim[0]!) - 8 * speed[0]!;
      let ay = 16 * (ty - aim[1]!) - 8 * speed[1]!;
      let az = 16 * (tz - aim[2]!) - 8 * speed[2]!;
      if (overX !== 0) {
        ax += 160 * overX;
        if ((vx - speed[0]!) * overX > 0) ax += 14 * (vx - speed[0]!);
      }
      ay += 160 * overUp * ce;
      az -= 160 * overUp * se;
      const push = Math.hypot(ax, ay, az);
      const k = push > PUSH ? PUSH / push : 1;
      speed[0] = speed[0]! + ax * k * h;
      speed[1] = speed[1]! + ay * k * h;
      speed[2] = speed[2]! + az * k * h;
      aim[0] = aim[0]! + speed[0]! * h;
      aim[1] = aim[1]! + speed[1]! * h;
      aim[2] = aim[2]! + speed[2]! * h;
    }

    const ex = clamp(places.gantry[0] + 0.7 * aim[0]!, -40, 40);
    const far = Math.hypot(aim[0]! - ex, aim[1]! - ey, aim[2]! - ez);
    let fov = 2 * Math.atan(picture / 2 / far);
    if (small) {
      const there = Math.hypot(bx - ex, ey - 0.9, ez - bz);
      const flat = (ez - bz) / there;
      fov = Math.min(fov, 2 * Math.atan((tall * flat) / 2 / there));
    }
    look(shot, ex, ey, ez, aim[0]!, aim[1]!, aim[2]!, fov);
    yaw = 0;
  }

  /** Opens the lens when the ball nears the edge of a low camera. */
  function widen(dt: number, base: number, aspect: number, snap: boolean): void {
    shot.fov = base;
    project(shot, aspect, ball[0]!, ball[1]!, ball[2]!, shown);
    const out = shown[2]! > 0 ? Math.max(Math.abs(shown[0]!), Math.abs(shown[1]!)) : 2;
    const want =
      out > 0.72 ? Math.min(1.3, 2 * Math.atan((Math.tan(base / 2) * out) / 0.72)) : base;
    if (snap) put(FOV, want);
    else ease(soft, softSpeed, FOV, want, 0.35, dt);
    shot.fov = soft[FOV]!;
  }

  function end(dt: number, view: View, places: Places, aspect: number, snap: boolean): void {
    const side = ends;
    const bz = ball[2]!;
    // never closer than this ahead, or it would look down and turn about
    const bx = side * Math.min(side * ball[0]!, places.free.x - 1 - 18);
    if (snap) {
      put(AX, bx);
      put(AZ, bz);
      put(SIDE, bz * 0.4);
    } else {
      ease(soft, softSpeed, AX, bx, 0.5, dt);
      ease(soft, softSpeed, AZ, bz, 0.5, dt);
      ease(soft, softSpeed, SIDE, bz * 0.4, 1.5, dt);
    }
    const ex = side * (places.free.x - 1);
    const ey = clamp(13 * (1 + 0.7 * (view.height - 0.5)), 0.6, places.free.roof - 0.5);
    const ez = clamp(soft[SIDE]!, 1 - places.free.z, places.free.z - 1);
    look(shot, ex, ey, ez, soft[AX]!, 0.8, soft[AZ]!, 0.6);
    widen(dt, 0.75 - 0.3 * view.zoom, aspect, snap);
    yaw = (side * Math.PI) / 2;
  }

  function behind(
    dt: number,
    f: Float32Array,
    w: Uint32Array,
    view: View,
    places: Places,
    aspect: number,
    snap: boolean,
  ): void {
    const at = person(subject) + Body.pos;
    const px = f[at]!;
    const pz = f[at + 2]!;
    const way = attacks(subject < 11 ? 0 : 1, w[Now.half]!);
    const dx = ball[0]! - px;
    const dz = ball[2]! - pz;
    const gap = Math.hypot(dx, dz);
    const pull = Math.min(gap / 3, 1) * 2;
    const hx = way + (gap > 0 ? (dx / gap) * pull : 0);
    const hz = gap > 0 ? (dz / gap) * pull : 0;
    const want = yawTo(hx, hz);
    const back = 7 * (1.3 - 0.6 * view.zoom);
    // where the camera still stands in free air whichever way it looks
    const tx = clamp(px, back + 1.5 - places.free.x, places.free.x - back - 1.5);
    const tz = clamp(pz, back + 1.5 - places.free.z, places.free.z - back - 1.5);
    if (snap) {
      put(AX, tx);
      put(AZ, tz);
      put(HEAD, want);
    } else {
      steer(AX, tx, 5, 80, 30, dt);
      steer(AZ, tz, 5, 80, 30, dt);
      let turn = want - soft[HEAD]!;
      turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
      // never spins fast
      steer(HEAD, soft[HEAD]! + turn, 3, 5, 1.6, dt);
    }
    const head = soft[HEAD]!;
    const fx = -Math.sin(head);
    const fz = -Math.cos(head);
    const ex = clamp(soft[AX]! - fx * back - fz * 0.9, 0.5 - places.free.x, places.free.x - 0.5);
    const ez = clamp(soft[AZ]! - fz * back + fx * 0.9, 0.5 - places.free.z, places.free.z - 0.5);
    const ey = clamp(3 * (1 + 0.7 * (view.height - 0.5)), 0.6, places.free.roof - 0.5);
    look(shot, ex, ey, ez, ex + fx * 14, 0.8, ez + fz * 14, 0.8);
    widen(dt, 0.8, aspect, snap);
    yaw = head - 2 * Math.PI * Math.round(head / (2 * Math.PI));
  }

  return {
    shot,
    get yaw() {
      return yaw;
    },
    update(dt, floats, words, view, places, aspect, screen, cut) {
      clock += dt;
      const bx = floats[Match.pos]!;
      const by = floats[Match.pos + 1]!;
      const bz = floats[Match.pos + 2]!;
      const jumped = Math.hypot(bx - ball[0]!, by - ball[1]!, bz - ball[2]!) > 4;
      ball[0] = bx;
      ball[1] = by;
      ball[2] = bz;

      const lead = words[Now.leads]!;
      const owner = words[Now.owner]!;
      if (cut) subject = NONE;
      if (lead !== NONE) subject = lead;
      else if (owner !== NONE) subject = owner;
      const next = view.kind === "behind" && subject === NONE ? "tele" : view.kind;
      // the led team defends this end; the ends swap with the half, and that is a cut
      const side =
        words[Now.phase] === Phase.shootout
          ? Math.sign(floats[Match.spot]! || 1)
          : -attacks(lead < 22 && lead >= 11 ? 1 : 0, words[Now.half]!);
      // a change of kind cuts: a glide between two cameras would fly through the stands
      const fresh = cut || next !== kind || (next === "end" && side !== ends);
      // the camera over the shoulder keeps to its player and follows such a ball by itself
      const glide = !fresh && jumped && next !== "behind";
      kind = next;
      ends = side;
      const snap = fresh || glide;

      if (next === "end") end(dt, view, places, aspect, snap);
      else if (next === "behind") behind(dt, floats, words, view, places, aspect, snap);
      else television(dt, floats, words, view, places, aspect, screen, snap);

      const { eye, at } = shot;
      if (fresh) gliding = GLIDE;
      else if (glide) {
        gliding = 0;
        for (let k = 0; k < 3; k++) {
          left[k] = last[k]! - eye[k]!;
          left[k + 3] = last[k + 3]! - at[k]!;
        }
        left[6] = last[6]! - shot.fov;
      }
      if (gliding < GLIDE) {
        gliding = Math.min(GLIDE, gliding + dt);
        const t = gliding / GLIDE;
        const keep = 1 - t * t * t * (10 - 15 * t + 6 * t * t);
        for (let k = 0; k < 3; k++) {
          eye[k] = eye[k]! + left[k]! * keep;
          at[k] = at[k]! + left[k + 3]! * keep;
        }
        shot.fov += left[6]! * keep;
      }
      for (let k = 0; k < 3; k++) {
        last[k] = eye[k]!;
        last[k + 3] = at[k]!;
      }
      last[6] = shot.fov;

      // the operator's hand, after the glide has taken its picture
      if (!view.calm && (next === "tele" || next === "wide")) {
        const far = Math.hypot(at[0]! - eye[0]!, at[1]! - eye[1]!, at[2]! - eye[2]!);
        at[0] = at[0]! + far * 0.0012 * (Math.sin(clock * 0.71) + 0.5 * Math.sin(clock * 1.63));
        at[1] = at[1]! + far * 0.0008 * (Math.sin(clock * 0.93 + 2) + 0.5 * Math.sin(clock * 1.31));
      }
    },
  };
}
