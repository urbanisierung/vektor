/** The camera: behind the founder, never behind a wall. Mouse, stick and thumb turn it; a lock-on turns it by itself. */
import { type Engine, isLean } from "@vektor/engine";
import { createGround } from "../core/ground";
import { DOORS, type Region } from "../core/map";
import type { KnellSim } from "../core/sim";
import { FOES } from "../core/tuning";
import { turnBetween, type World } from "../core/world";
import { tunnel } from "../look/city";
import { pointed } from "../look/shapes";

const { sin, cos, max, min, exp, hypot, atan2, abs, PI } = Math;
/** Room that it keeps to walls, floors and ceilings. */
const ROOM = 0.32;

export interface Eye {
  /** Radians, as the shell's look has them: 0 looks to -z, left is more; up is more. */
  yaw: number;
  pitch: number;
  /** Behind the title it goes its own way. */
  home: boolean;
  /** Little of everything that shakes. */
  calm: boolean;
  /** So near that the founder would only be in the way. */
  readonly close: boolean;
  shake(strength: number): void;
  /** Behind the founder at once. */
  cut(): void;
  update(dt: number, time: number, aspect: number): void;
}
const ground = createGround();
/** How high one can look out at a place in a region: its ceiling, or what the vault leaves. */
function above(r: Region, x: number, z: number): number {
  if (r.ceil === null) return 1e3;
  const own = tunnel(r);
  if (own) {
    const [x0, z0, x1, z1] = r.box!;
    const t = own.along === "x" ? ((z - z0) / (z1 - z0)) * 2 - 1 : ((x - x0) / (x1 - x0)) * 2 - 1;
    return own.spring + (own.top - own.spring) * pointed(max(-1, min(1, t))) - 0.2;
  }
  return (
    r.ceil - (r.style === "cistern" ? 1.1 : r.style === "nave" || r.style === "choir" ? 7 : 0.55)
  );
}
/** Whether the camera may be there. `soft`: with a little less room, for where one stands at a wall. */
export function mayBe(w: World, x: number, y: number, z: number, room = ROOM): boolean {
  if (ground.sees(x, z) < room) return false;
  const r = ground.regionAt(x, z);
  if (!r) return false;
  const floor = r.pit ? w.y - 2 : w.floor(x, z);
  if (y < floor + room * 0.8 || y > above(r, x, z) - room * 0.5) return false;
  for (let i = 0; i < DOORS.length; i++) {
    const d = DOORS[i]!;
    // Grilles and falling water let one see, but the camera stays on this side of them, too.
    if (w.open[i]! > 0.6 || y > d.y + d.high + 0.4 || y < d.y - 0.4) continue;
    if (x > d.box[0] - room && x < d.box[2] + room && z > d.box[1] - room && z < d.box[3] + room)
      return false;
  }
  return true;
}
/** Metres from a point along a direction until something is in the way. */
export function reach(
  w: World,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  most: number,
): number {
  // prettier-ignore
  const step = 0.12;
  // One may stand closer to a wall than the camera may: it is let out from there.
  for (let d = step; d <= most; d += step) {
    const room = min(ROOM, 0.1 + d * 0.32);
    if (!mayBe(w, x + dx * d, y + dy * d, z + dz * d, room)) return max(0, d - step);
  }
  return most;
}

export function createEye(engine: Engine, sim: KnellSim): Eye {
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  let [px, py, pz] = [0, 0, 0];
  let far = 3;
  let wide = 4;
  let shaking = 0;
  let side = 0;
  let lift = 0;
  let fov = 1.02;
  let homeTurn = 0;
  let fresh = true;
  let close = false;
  camera.near = 0.12;
  const eye: Eye = {
    yaw: 0,
    pitch: -0.16,
    home: true,
    calm: false,
    get close() {
      return close;
    },
    shake(strength) {
      shaking = max(shaking, strength * (eye.calm ? 0.15 : 1));
    },
    cut() {
      fresh = true;
      eye.yaw = sim.world.yaw + PI;
      eye.pitch = -0.16;
    },
    update(dt, time, aspect) {
      const { world: w, alpha } = sim;
      const x = w.px + (w.x - w.px) * alpha;
      const y = w.py + (w.y - w.py) * alpha;
      const z = w.pz + (w.z - w.pz) * alpha;
      const { lock, boss } = w;
      const great = boss !== null || (lock?.row.size ?? 0) > 0.9;
      const tall = aspect < 0.8;
      let fixed = 0;
      if (eye.home) {
        homeTurn += dt * 0.05;
        eye.yaw = w.yaw + 0.55 + 0.35 * sin(homeTurn);
        eye.pitch = 0.02;
      } else if (lock) {
        // Both in view: over the shoulder, looking at the one held.
        const [dx, dz] = [lock.x - x, lock.z - z];
        const away = max(0.6, hypot(dx, dz));
        const to = atan2(-dx, -dz);
        const k = 1 - exp(-dt * (away < 1.6 ? 3 : 7));
        eye.yaw += turnBetween(eye.yaw, to) * k;
        const high = min(FOES[lock.kind].bell, 3.2) * 0.55 + lock.y - y;
        const down = max(-0.42, min(0.3, atan2(high - 1.9, away + 3))) - (great ? 0.03 : 0.05);
        eye.pitch += (down - eye.pitch) * k * 0.6;
        fixed = 1;
      } else if (w.running && dt > 0) {
        // Comes round by itself, slowly, when one runs aside.
        const off = turnBetween(eye.yaw, w.yaw + PI);
        if (abs(off) < 2.4) eye.yaw += off * dt * 0.55;
      }
      eye.pitch = max(-1.15, min(0.75, eye.pitch));
      if (eye.yaw > PI) eye.yaw -= 2 * PI;
      else if (eye.yaw < -PI) eye.yaw += 2 * PI;

      // What it turns about: over the founder's shoulders, and a moment behind.
      const ease = fresh ? 1 : 1 - exp(-dt * 13);
      const slow = fresh ? 1 : 1 - exp(-dt * 7);
      px += (x - px) * ease;
      pz += (z - pz) * ease;
      py += (y - py) * slow;
      const sits = w.resting ? 1 : 0;
      const high = w.act === "fallen" ? 0.7 : 1.52 - sits * 0.55;
      const goal = eye.home ? 3.4 : (great ? 5.6 : 4.1) - sits * 0.9 + (tall ? 0.9 : 0);
      wide += (goal - wide) * (fresh ? 1 : 1 - exp(-dt * 2.2));
      side +=
        ((eye.home ? (tall ? 0 : -0.95) : fixed * 0.42) - side) * (fresh ? 1 : 1 - exp(-dt * 3));
      lift += (high - lift) * (fresh ? 1 : 1 - exp(-dt * 5));
      const [sy, cy, sp, cp] = [sin(eye.yaw), cos(eye.yaw), sin(eye.pitch), cos(eye.pitch)];
      // To the right of the founder, as far as there is room for it.
      const [rx, rz] = [cy, -sy];
      const turn = Math.sign(side) || 1;
      // What it turns about lags behind, and may not lag through a corner.
      if (!mayBe(w, px, py + lift, pz, 0.1)) [px, py, pz] = [x, y, z];
      const beside =
        turn *
        min(abs(side), reach(w, px, py + lift, pz, rx * turn, 0, rz * turn, abs(side) + 0.01));
      const [ax, ay, az] = [px + rx * beside, py + lift, pz + rz * beside];
      const [bx, by, bz] = [sy * cp, -sp, cy * cp];
      const free = reach(w, ax, ay, az, bx, by, bz, wide);
      // In at once, out again slowly.
      far = fresh || free < far ? free : far + (free - far) * (1 - exp(-dt * 3.2));
      const d = far;
      close = d < 0.75;
      shaking *= exp(-9 * dt);
      const s = shaking * 0.055;
      const jx = sin(time * 71) * s;
      const jy = sin(time * 83 + 1) * s;
      const { position: p, target: t } = camera;
      p[0] = ax + bx * d + rx * jx;
      p[1] = ay + by * d + jy;
      p[2] = az + bz * d + rz * jx;
      t[0] = ax - bx * 6 + rx * jx * 0.4;
      t[1] = ay - by * 6 + jy * 0.4;
      t[2] = az - bz * 6 + rz * jx * 0.4;
      const run = w.running && !eye.calm ? 0.05 : 0;
      fov += ((eye.home ? 0.78 : tall ? 1.18 : 0.98) + run - fov) * (fresh ? 1 : 1 - exp(-dt * 4));
      camera.fov = fov;
      camera.roll = 0;
      lens.focus = lock ? hypot(lock.x - p[0]!, lock.z - p[2]!) : d + 1.5;
      lens.aperture = lean ? 0 : eye.home || w.resting ? 0.03 : 0;
      if (fresh) lens.cut = true;
      fresh = false;
    },
  };
  return eye;
}
