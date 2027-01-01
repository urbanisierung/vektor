/** The view from behind: heavy and calm, never upside down. */
import { Plane } from "@vektor/hudson-wasm";
import { aim, clamp, DEG, direction, ease, floorAt, Spring, unwrap } from "./aim";
import { placesOf } from "./places";
import type { Seeing, Viewpoint } from "./seeing";

/** Places looked at along the line from the aircraft to the camera. */
const STEPS = 16;
/** A house that asks for more than this much higher is passed by coming closer. */
const LIFT = 8;
const CLOSEST = 0.2;

export function createBehind(seeing: Seeing): Viewpoint {
  const { camera, craft, city } = seeing;
  const { position, axes, velocity } = craft;
  const yaw = new Spring(3.2);
  const pitch = new Spring(3.2);
  const tilt = new Spring(3);
  const turn = new Spring(2);
  const eye = new Float64Array(3);
  const forward = new Float64Array(3);
  const boom = new Float64Array(3);
  const ahead = new Float64Array(3);
  let heading = 0;
  let speed = 0;
  let surge = 0;
  let reach = 1;
  let lift = 0;
  /** Metres that the camera stays behind when the aircraft is pushed up or drops, and how it trembles. */
  const heave = new Spring(5);
  let clock = 0;
  let wantReach = 1;
  let wantLift = 0;

  /** What the houses ask of the line from (x, y, z) along `boom`, up to `far` of it. */
  const survey = (x: number, y: number, z: number, far: number): void => {
    for (let i = STEPS / 4; i <= STEPS * far; i++) {
      const f = i / STEPS;
      const need = city.top(x + boom[0]! * f, z + boom[2]! * f) + 1 - (y + boom[1]! * f);
      if (need <= 0) continue;
      if (need / f > LIFT) {
        wantReach = Math.min(wantReach, Math.max(CLOSEST, (i - 1) / STEPS));
        return;
      }
      wantLift = Math.max(wantLift, need / f);
    }
  };

  return {
    update(dt, cut) {
      const places = placesOf(craft.kind);
      const fx = -axes[6]!;
      const fy = -axes[7]!;
      const fz = -axes[8]!;
      // Halfway between nose and flight path, once it really flies forwards.
      const along = velocity[0]! * fx + velocity[1]! * fy + velocity[2]! * fz;
      const whole = Math.hypot(velocity[0]!, velocity[1]!, velocity[2]!);
      const blend = whole > 1 ? 0.5 * clamp((along - 3) / 12, 0, 1) : 0;
      const wx = fx + (whole > 1 ? velocity[0]! / whole - fx : 0) * blend;
      const wy = fy + (whole > 1 ? velocity[1]! / whole - fy : 0) * blend;
      const wz = fz + (whole > 1 ? velocity[2]! / whole - fz : 0) * blend;
      const level = Math.hypot(wx, wz);
      // Near the vertical the heading says nothing: keep the old one.
      if (cut) heading = level > 1e-3 ? Math.atan2(wx, -wz) : craft.heading;
      else if (level > 0.35) heading = unwrap(Math.atan2(wx, -wz), heading);
      const climb = clamp(Math.atan2(wy, level), -60 * DEG, 60 * DEG) * 0.85;
      // How far the right wing hangs: it goes to nothing upside down instead of jumping.
      const bank = seeing.reducedMotion ? 0 : Math.asin(clamp(-axes[1]!, -1, 1));
      const rate = clamp(craft.floats[Plane.turnRate]! * 0.3, -0.15, 0.15);
      if (cut) {
        yaw.cut(heading);
        pitch.cut(climb);
        tilt.cut(bank);
        turn.cut(rate);
        heave.cut(0);
        speed = whole;
        surge = 0;
      } else if (dt > 0) {
        yaw.step(heading, dt);
        pitch.step(climb, dt);
        tilt.step(bank, dt);
        turn.step(rate, dt);
        heave.step(clamp((craft.floats[Plane.load]! - 1) * 0.5, -0.5, 0.7), dt);
        clock += dt;
        surge += ((whole - speed) / dt - surge) * ease(2, dt);
        speed = whole;
      }
      const breath = seeing.reducedMotion ? 0 : clamp(surge * 0.15, -1, 1.2);

      const way = yaw.value + seeing.yaw;
      const up = clamp(pitch.value + seeing.pitch, -80 * DEG, 80 * DEG);
      const back = places.back / seeing.zoom + breath;
      direction(boom, way, up);
      boom[0]! *= -back;
      boom[1] = -boom[1]! * back + places.up / seeing.zoom;
      boom[2]! *= -back;

      const x = position[0]!;
      const y = position[1]!;
      const z = position[2]!;
      wantReach = 1;
      wantLift = 0;
      survey(x, y, z, 1.25);
      // Where it will be in half a second, so that the camera moves in time.
      survey(x + velocity[0]! * 0.5, y + velocity[1]! * 0.5, z + velocity[2]! * 0.5, 1);
      if (cut) {
        reach = wantReach;
        lift = wantLift;
      } else {
        reach += (wantReach - reach) * ease(wantReach < reach ? 6 : 1.2, dt);
        lift += (wantLift - lift) * ease(wantLift > lift ? 6 : 1.2, dt);
      }
      // Never through a wall, however late the easing is.
      for (let i = STEPS / 4; i <= STEPS; i++) {
        const f = i / STEPS;
        if (f > reach) break;
        const high = y + (boom[1]! + lift) * f;
        if (city.top(x + boom[0]! * f, z + boom[2]! * f) + 0.3 > high) {
          reach = Math.max(CLOSEST, (i - 1) / STEPS);
          break;
        }
      }
      eye[0] = x + boom[0]! * reach;
      eye[1] = y + (boom[1]! + lift) * reach;
      eye[2] = z + boom[2]! * reach;
      if (!seeing.reducedMotion) {
        const shake = craft.floats[Plane.shake]! * 0.05 * reach;
        eye[1] += shake * (Math.sin(clock * 71) + Math.sin(clock * 47)) - heave.value * reach;
      }
      eye[1] = Math.max(eye[1], floorAt(city, eye[0], eye[2]));

      // Look ahead of the aircraft; less far when close or high, so that it stays in the picture.
      const far = (20 * reach) / (1 + lift * reach * 0.2);
      direction(ahead, way + turn.value, up);
      forward[0] = x + ahead[0]! * far - eye[0];
      forward[1] = y + ahead[1]! * far + 0.6 - eye[1];
      forward[2] = z + ahead[2]! * far - eye[2];
      camera.fov = 1;
      camera.near = 0.3;
      aim(camera, eye, forward, -0.3 * tilt.value);
    },
  };
}
