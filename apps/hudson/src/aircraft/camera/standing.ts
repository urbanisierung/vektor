/** Cameras that stand somewhere and follow with a long lens: fly-by and tower. */
import { aim, clamp, DEG, direction, floorAt, inSight } from "./aim";
import type { Seeing, Viewpoint } from "./seeing";

/** Writes a place for the camera into `out`; returns how far the aircraft may get before the next. */
type Pick = (out: Float64Array) => number;

/** Metres over the ground above which a camera from below would show nothing but sky. */
const HIGH = 120;
/** Down to the aircraft from a camera that is up there with it: the city lies behind, the horizon near the top. */
const DOWN = Math.tan(6 * DEG);

/** `frame`: half the height of the picture at the aircraft, metres. */
function createStanding(
  seeing: Seeing,
  pick: Pick,
  frame: number,
  narrow: number,
  wide: number,
): Viewpoint {
  const { camera, craft, city } = seeing;
  const { position } = craft;
  const eye = new Float64Array(3);
  const to = new Float64Array(3);
  const forward = new Float64Array(3);
  let hidden = 0;
  let lost = 0;

  return {
    update(dt, cut) {
      const far = Math.hypot(position[0]! - eye[0]!, position[2]! - eye[2]!);
      hidden = inSight(city, eye, position) ? 0 : hidden + dt;
      // Also when the city has arrived around it since it was chosen, and when the aircraft has climbed into the sky.
      const sky =
        position[1]! - eye[1]! > far * DOWN &&
        position[1]! - city.ground(position[0]!, position[2]!) > HIGH;
      if (cut || far > lost || sky || hidden > 0.6 || city.top(eye[0]!, eye[2]!) + 0.3 > eye[1]!) {
        lost = pick(eye);
        hidden = 0;
      }
      for (let c = 0; c < 3; c++) to[c] = position[c]! - eye[c]!;
      const distance = Math.hypot(to[0]!, to[1]!, to[2]!);
      const yaw = Math.atan2(to[0]!, -to[2]!) + seeing.yaw;
      const fov = clamp(2 * Math.atan(frame / Math.max(distance, 1)), narrow, wide);
      camera.fov = clamp(fov / seeing.zoom, 3 * DEG, 90 * DEG);
      // The aircraft a little above the middle: more of the city below it.
      const elevation = Math.atan2(to[1]!, Math.hypot(to[0]!, to[2]!));
      const pitch = elevation - camera.fov * 0.12 + seeing.pitch;
      direction(forward, yaw, clamp(pitch, -85 * DEG, 85 * DEG));
      camera.near = 0.3;
      aim(camera, eye, forward, 0);
    },
  };
}

/** Ahead on the path, a little beside and below. */
export function createFlyby(seeing: Seeing): Viewpoint {
  const { craft, city } = seeing;
  const { position, velocity, axes } = craft;
  let side = 1;
  let turn = 0;

  const pick: Pick = (out) => {
    const speed = Math.hypot(velocity[0]!, velocity[1]!, velocity[2]!);
    const moving = speed > 5;
    const dx = moving ? velocity[0]! / speed : -axes[6]!;
    const dy = moving ? velocity[1]! / speed : 0;
    const dz = moving ? velocity[2]! / speed : -axes[8]!;
    const level = Math.hypot(dx, dz) || 1;
    const ahead = clamp(speed * 3, 40, 200);
    side = -side;
    // Every third time from above, with the city behind it; high up every time, or there is only sky.
    const high = position[1]! - city.ground(position[0]!, position[2]!) > HIGH;
    const above = 14 + Math.max(0, velocity[1]!) * 3;
    const height = turn++ % 3 === 2 || high ? above : -6;
    const lost = high ? 300 : 400;
    // Both sides, nearer and higher each time, until one can see the aircraft.
    for (let i = 0; i < 8; i++) {
      const hand = i % 2 === 0 ? side : -side;
      const near = 1 - (i >> 1) * 0.2;
      const beside = hand * (16 + (i >> 1) * 4);
      out[0] = position[0]! + dx * ahead * near - (dz / level) * beside;
      out[2] = position[2]! + dz * ahead * near + (dx / level) * beside;
      const wanted = position[1]! + dy * ahead * near + height + (i >> 1) * 12;
      const floor = floorAt(city, out[0], out[2]);
      out[1] = Math.max(wanted, floor);
      if (floor < wanted + 15 && inSight(city, out, position)) return lost;
    }
    out[0] = position[0]! + dx * 60;
    out[2] = position[2]! + dz * 60;
    out[1] = Math.max(position[1]! + above, floorAt(city, out[0], out[2]));
    return lost;
  };
  return createStanding(seeing, pick, 10, 9 * DEG, 50 * DEG);
}

/** The best of the roofs around, or a mast 60 m high; with the aircraft high up, a place in the air beside it. */
export function createTower(seeing: Seeing): Viewpoint {
  const { craft, city } = seeing;
  const { position, velocity, axes } = craft;
  const place = new Float64Array(3);

  /** Ahead and beside, a little above: near enough that it fills a fifth of the picture. */
  const aloft: Pick = (out) => {
    const fx = -axes[6]!;
    const fz = -axes[8]!;
    const level = Math.hypot(fx, fz) || 1;
    const climb = Math.max(0, velocity[1]!) * 3;
    for (let i = 0; i < 6; i++) {
      const hand = i % 2 === 0 ? 1 : -1;
      const ahead = 110 - (i >> 1) * 40;
      const beside = 90 * hand;
      out[0] = position[0]! + (fx * ahead - fz * beside) / level;
      out[2] = position[2]! + (fz * ahead + fx * beside) / level;
      const up = position[1]! + Math.hypot(ahead, beside) * DOWN + climb;
      out[1] = Math.max(up, floorAt(city, out[0], out[2]) + 3);
      if (out[1] < up + 40 && inSight(city, out, position)) return 320;
    }
    out[1] = Math.max(position[1]! + 60, floorAt(city, out[0]!, out[2]!));
    return 320;
  };

  const pick: Pick = (out) => {
    let best = -Infinity;
    // Far enough away that one does not stare straight up at it.
    const height = position[1]! - city.ground(position[0]!, position[2]!);
    if (height > HIGH) return aloft(out);
    const near = clamp(height * 2.2, 140, 800);
    for (let i = 0; i < 32; i++) {
      const angle = (i % 16) * (Math.PI / 8) + craft.heading;
      const radius = i < 16 ? near : near * 1.6;
      place[0] = position[0]! + Math.sin(angle) * radius;
      place[2] = position[2]! - Math.cos(angle) * radius;
      const roof = city.top(place[0], place[2]);
      place[1] = Math.max(roof + 4, city.ground(place[0], place[2]) + 60);
      // High is good, far above the aircraft is not; ahead is better than behind, beside better than under its path.
      let score = Math.min(place[1], position[1]! + 20);
      score -= Math.max(0, place[1] - position[1]! - 20) * 2;
      const off = angle - craft.heading;
      score += Math.cos(off) * 15 + Math.abs(Math.sin(off)) * 25 - radius * 0.05;
      if (score <= best || !inSight(city, place, position)) continue;
      best = score;
      out.set(place);
    }
    if (best > -Infinity) return near * 3.2;
    out[0] = position[0]!;
    out[2] = position[2]! + 100;
    out[1] = Math.max(position[1]! + 30, floorAt(city, out[0], out[2]));
    return 600;
  };
  return createStanding(seeing, pick, 16, 7 * DEG, 45 * DEG);
}
