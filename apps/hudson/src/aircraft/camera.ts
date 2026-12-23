import type { Camera } from "@vektor/engine";
import { Plane } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";

/** Turns a vector of the aircraft into the world. */
export function turned(
  out: Float32Array,
  floats: Float32Array,
  x: number,
  y: number,
  z: number,
): void {
  const [qx = 0, qy = 0, qz = 0, qw = 1] = floats.subarray(Plane.rot, Plane.rot + 4);
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[0] = x + qw * tx + qy * tz - qz * ty;
  out[1] = y + qw * ty + qz * tx - qx * tz;
  out[2] = z + qw * tz + qx * ty - qy * tx;
}

/** From behind and a little above; swings after the aircraft. Plain, see docs/plan/hudson/aircraft.md. */
export function createCamera(camera: Camera, sim: Sim) {
  const forward = new Float32Array(3);
  const smooth = new Float32Array(3);
  camera.fov = 1;
  camera.near = 0.3;
  let begun = false;
  return {
    update(dt: number): void {
      const { floats } = sim;
      turned(forward, floats, 0, 0, -1);
      const follow = begun ? 1 - Math.exp(-dt * 4) : 1;
      begun = true;
      for (let c = 0; c < 3; c++) {
        smooth[c] = smooth[c]! + (forward[c]! - smooth[c]!) * follow;
        const at = floats[Plane.pos + c]!;
        const up = c === 1 ? 1 : 0;
        camera.position[c] = at - smooth[c]! * 14 + up * 3.4;
        camera.target[c] = at + forward[c]! * 30 + up * 2;
      }
      camera.roll = floats[Plane.bank]! * -0.35;
    },
  };
}
