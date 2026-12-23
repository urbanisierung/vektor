import type { Camera } from "@vektor/engine";
import { Act, Foe, FOE_STRIDE, FoeKind, FOES_AT, Hero, type Valley } from "@vektor/longshadow-wasm";

/** Metres, radians, seconds. `*K` is how fast something blends: larger is faster. */
const TUNE = {
  /** Distance, extra fov and pivot height above her feet. */
  ground: { away: 4.6, fov: 0, lift: 1.55 },
  sprint: { away: 5.4, fov: 0.06, lift: 1.55 },
  glide: { away: 7.5, fov: 0.14, lift: 1.55 },
  climb: { away: 5.6, fov: 0, lift: 1.9 },
  /** Her feet are 1.25 under the water. */
  swim: { away: 4.4, fov: 0, lift: 1.7 },
  dive: { away: 3.6, fov: 0, lift: 0.9 },
  hurt: { away: 3.9, fov: 0, lift: 1.4 },
  fov: 0.95,
  sprintAbove: 5.5,
  /** Climbing upward: the pivot goes higher and the view tips up. */
  upAbove: 0.2,
  upLift: 0.3,
  upPitch: 0.12,
  /** The pivot, away from the wall she climbs. */
  offWall: 0.9,
  shoulder: 0.3,
  chest: 1.1,
  bankRoll: 0.25,
  /** Kept clear of what the rays hit, and how far the outer rays end from the middle one. */
  room: 0.3,
  beside: 0.2,
  corner: 0.25,
  swimsAt: 1.25,
  overWater: 0.3,
  modeK: 5,
  outK: 3,
  followK: 40,
  /** Vertical spring, and the most it may trail her. */
  spring: 12,
  trail: 1.2,
  warp: 5,
  lockK: 10,
  lockPitch: -0.15,
  lockGrow: 0.6,
  lockMost: 8,
  /** Looks this much higher at the bell wardens, which are as tall as houses. */
  lockTall: 1.6,
  shake: 0.03 / Math.sqrt(3),
  shakeRoll: (0.4 * Math.PI) / 180,
  shakeK: 6,
  /** Downward speed from which a landing shakes. */
  hard: 6,
};

export interface CameraOptions {
  /** Base, vertical. */
  fov: number;
  /** 0..1 */
  shake: number;
  /** No shake, no roll, no change of fov. */
  reduced: boolean;
}

const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Smooth noise, -1..1. */
const noise = (t: number, seed: number): number =>
  (Math.sin(t * 31 + seed) + Math.sin(t * 47 + seed * 2.3)) / 2;

/** Looks over Tam's shoulder and stays in front of walls, ceilings and ground. */
export function createCamera(
  camera: Camera,
  valley: Pick<Valley, "ray">,
  initial?: Partial<CameraOptions>,
) {
  const options: CameraOptions = { fov: TUNE.fov, shake: 1, reduced: false, ...initial };
  let started = false;
  // Where she was last time, and how.
  let lastX = 0;
  let lastY = 0;
  let lastZ = 0;
  let lastAct: number = Act.ground;
  let lastFall = 0;
  // The followed feet.
  let fx = 0;
  let fy = 0;
  let fz = 0;
  let vy = 0;
  // Blended.
  let dist = 0;
  let away = 0;
  let extraFov = 0;
  let lift = 0;
  let tilt = 0;
  let offX = 0;
  let offY = 0;
  let offZ = 0;
  let roll = 0;
  let wet = 0;
  let open = 1;
  let water = -Infinity;
  let lock = 0;
  let lockYaw = 0;
  let midX = 0;
  let midY = 0;
  let midZ = 0;
  let amount = 0;
  let time = 0;

  /** How far one can go from a point, out of `length`, keeping room. */
  const free = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    length: number,
  ): number => {
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-6) return length;
    const hit = valley.ray(x, y, z, dx / l, dy / l, dz / l, l + TUNE.room);
    return Math.max(0, Math.min(1, (hit - TUNE.room) / l)) * length;
  };
  const shake = (by: number): void => {
    amount = Math.min(1, Math.max(amount, by));
  };

  const view = {
    options,
    /** The yaw really used, lock-on included: movement goes by this one. */
    yaw: 0,
    shake,
    update(floats: Float32Array, yaw: number, pitch: number, dt: number): void {
      const x = floats[Hero.pos]!;
      const y = floats[Hero.pos + 1]!;
      const z = floats[Hero.pos + 2]!;
      const act = floats[Hero.act]!;
      const velY = floats[Hero.vel + 1]!;
      const speed = Math.hypot(floats[Hero.vel]!, floats[Hero.vel + 2]!);
      const snap = !started || Math.hypot(x - lastX, y - lastY, z - lastZ) > TUNE.warp;
      const k = (rate: number): number => (snap ? 1 : 1 - Math.exp(-rate * dt));

      // Follow her. Both are exact for a steady speed, so the frame rate does not matter.
      if (snap) {
        fx = x;
        fy = y;
        fz = z;
        vy = 0;
        amount = 0;
        open = 1;
        water = -Infinity;
      } else if (dt > 0) {
        const e = Math.exp(-TUNE.followK * dt);
        const sx = (x - lastX) / dt / TUNE.followK;
        const sz = (z - lastZ) / dt / TUNE.followK;
        fx = x - (sx + (lastX - fx - sx) * e);
        fz = z - (sz + (lastZ - fz - sz) * e);
        const w = TUNE.spring;
        const v = (y - lastY) / dt;
        const u = fy - lastY + (2 * v) / w;
        const du = vy - v;
        const s = Math.exp(-w * dt);
        const c = (du + w * u) * dt;
        fy = y - (2 * v) / w + (u + c) * s;
        vy = v + (du - w * c) * s;
        fy = Math.max(y - TUNE.trail, Math.min(y + TUNE.trail, fy));

        const flew = lastAct === Act.air || lastAct === Act.glide || lastAct === Act.leap;
        if (flew && (act === Act.ground || act === Act.roll) && -lastFall > TUNE.hard) {
          shake(0.35 - (lastFall + TUNE.hard) / 14);
        }
      }
      if (snap || dt > 0) {
        started = true;
        lastX = x;
        lastY = y;
        lastZ = z;
        lastAct = act;
        lastFall = velY;
      }

      const climbs = act === Act.climb || act === Act.mantle || act === Act.leap;
      const mode =
        act === Act.glide
          ? TUNE.glide
          : climbs
            ? TUNE.climb
            : act === Act.swim
              ? TUNE.swim
              : act === Act.dive
                ? TUNE.dive
                : act === Act.down || act === Act.hurt
                  ? TUNE.hurt
                  : speed > TUNE.sprintAbove
                    ? TUNE.sprint
                    : TUNE.ground;
      const upward = climbs && velY > TUNE.upAbove;
      const off = climbs ? TUNE.offWall : 0;
      const blend = k(TUNE.modeK);
      let wanted = mode.away;

      // Lock-on: turn until she is between the camera and the foe.
      const foe = floats[Hero.lock]!;
      const at = FOES_AT + foe * FOE_STRIDE;
      const locked = foe >= 0 && floats[at + Foe.kind]! !== 0;
      let toX = 0;
      let toY = 0;
      let toZ = 0;
      if (locked) {
        const ax = floats[at + Foe.pos]! - x;
        const az = floats[at + Foe.pos + 2]! - z;
        const apart = Math.hypot(ax, az);
        wanted = Math.max(
          wanted,
          Math.min(TUNE.lockMost, TUNE.ground.away + apart * TUNE.lockGrow),
        );
        if (apart > 0.3) {
          const behind = Math.atan2(-ax, -az);
          lockYaw = lock < 0.01 ? behind : lockYaw + wrap(behind - lockYaw) * k(TUNE.lockK);
        }
        toX = ax / 2;
        toY = (floats[at + Foe.pos + 1]! - y) / 2;
        if (floats[at + Foe.kind] === FoeKind.bell) toY += TUNE.lockTall;
        toZ = az / 2;
      }
      const turn = k(TUNE.lockK);
      lock += ((locked ? 1 : 0) - lock) * turn;
      midX += (toX - midX) * turn;
      midY += (toY - midY) * turn;
      midZ += (toZ - midZ) * turn;
      view.yaw = yaw + wrap(lockYaw - yaw) * lock;

      dist += (wanted - dist) * blend;
      extraFov += ((options.reduced ? 0 : mode.fov) - extraFov) * blend;
      lift += (mode.lift + (upward ? TUNE.upLift : 0) - lift) * blend;
      tilt += ((upward ? TUNE.upPitch : 0) - tilt) * blend;
      offX += (floats[Hero.normal]! * off - offX) * blend;
      offY += (floats[Hero.normal + 1]! * off - offY) * blend;
      offZ += (floats[Hero.normal + 2]! * off - offZ) * blend;
      const bank = act === Act.glide && !options.reduced ? floats[Hero.bank]! : 0;
      roll += (bank * TUNE.bankRoll - roll) * blend;
      // The surface is where she floats; she may still be sinking when she comes in.
      if (act === Act.swim) water = Math.max(water, y + TUNE.swimsAt);
      else if (act !== Act.dive) water = -Infinity;
      wet += ((act === Act.swim ? 1 : 0) - wet) * k(TUNE.lockK);
      const floor = water + TUNE.overWater;

      // The pivot: over her shoulder, and never through a wall or a ceiling as seen from her chest.
      const sin = Math.sin(view.yaw);
      const cos = Math.cos(view.yaw);
      const chest = y + Math.min(TUNE.chest, lift);
      const wishX = fx + offX + cos * TUNE.shoulder;
      let wishY = fy + lift + offY;
      const wishZ = fz + offZ - sin * TUNE.shoulder;
      if (act === Act.swim) wishY += wet * Math.max(0, floor - wishY);
      const gx = wishX - x;
      // Straight up first: along a slanted ray a ceiling would come too close.
      const rise = wishY - chest;
      const gy = rise > 0 ? free(x, chest, z, 0, rise, 0, rise) : rise;
      const gz = wishZ - z;
      const clear = free(x, chest, z, gx, gy, gz, 1);
      open = Math.min(clear, open + (1 - open) * k(TUNE.outK));
      const px = x + gx * open;
      const py = chest + gy * open;
      const pz = z + gz * open;

      // Behind the pivot, along the look angles.
      const up = (pitch + tilt) * (1 - lock) + TUNE.lockPitch * lock;
      const flat = Math.cos(up);
      let dx = sin * flat;
      let dy = -Math.sin(up) + 0.12;
      let dz = cos * flat;
      let length = Math.hypot(dx, dy, dz);
      dx /= length;
      dy /= length;
      dz /= length;
      let reach = dist;
      if (act === Act.swim) {
        // Swung up so that it ends above the water.
        const ex = dx * dist;
        const ey = dy * dist + wet * Math.max(0, floor - (py + dy * dist));
        const ez = dz * dist;
        reach = Math.hypot(ex, ey, ez);
        dx = ex / reach;
        dy = ey / reach;
        dz = ez / reach;
      }

      // One ray in the middle and four towards the corners of the picture.
      const ex = dx * reach;
      const ey = dy * reach;
      const ez = dz * reach;
      length = Math.hypot(dx, dz) || 1;
      const rx = (dz / length) * TUNE.corner;
      const rz = (-dx / length) * TUNE.corner;
      const ux = dy * rz;
      const uy = dz * rx - dx * rz;
      const uz = -dy * rx;
      const room = Math.min(
        free(px, py, pz, ex, ey, ez, reach),
        free(px, py, pz, ex + rx, ey, ez + rz, reach),
        free(px, py, pz, ex - rx, ey, ez - rz, reach),
        free(px, py, pz, ex + ux, ey + uy, ez + uz, reach),
        free(px, py, pz, ex - ux, ey - uy, ez - uz, reach),
      );
      // In at once, out slowly.
      away = snap ? room : Math.min(room, away + Math.max(0, reach - away) * k(TUNE.outK));
      const far = Math.max(0.05, away);

      // Walls, floors and ceilings met at a shallow angle: keep room straight beside, above and below as well.
      let cx = px + dx * far;
      let cz = pz + dz * far;
      let cy = py + dy * far;
      const side = TUNE.beside;
      cx += valley.ray(cx, cy, cz, 1, 0, 0, side) - valley.ray(cx, cy, cz, -1, 0, 0, side);
      cz += valley.ray(cx, cy, cz, 0, 0, 1, side) - valley.ray(cx, cy, cz, 0, 0, -1, side);
      cy += TUNE.room - valley.ray(cx, cy, cz, 0, -1, 0, TUNE.room);
      cy -= TUNE.room - valley.ray(cx, cy, cz, 0, 1, 0, TUNE.room);

      time += dt;
      amount *= Math.exp(-TUNE.shakeK * dt);
      const strength = options.reduced ? 0 : amount * options.shake;
      const jx = noise(time, 1) * strength * TUNE.shake;
      const jy = noise(time, 3) * strength * TUNE.shake;
      const jz = noise(time, 5) * strength * TUNE.shake;

      camera.position[0] = cx + jx;
      camera.position[1] = cy + jy;
      camera.position[2] = cz + jz;
      camera.target[0] = px + midX + jx;
      camera.target[1] = py + midY + jy;
      camera.target[2] = pz + midZ + jz;
      camera.fov = options.fov + extraFov;
      camera.roll = roll + noise(time, 7) * strength * TUNE.shakeRoll;
    },
  };
  return view;
}
