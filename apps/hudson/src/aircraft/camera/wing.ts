/** From the wing tip, looking in and ahead. */
import { toWorld } from "../craft";
import { aimUp, clamp, DEG, direction, floorAt } from "./aim";
import { placesOf } from "./places";
import type { Seeing, Viewpoint } from "./seeing";

export function createWing(seeing: Seeing): Viewpoint {
  const { camera, craft, city } = seeing;
  const { axes, position } = craft;
  const eye = new Float64Array(3);
  const local = new Float64Array(3);
  const forward = new Float64Array(3);
  const up = new Float64Array(3);

  return {
    update() {
      const { wing, wingLook } = placesOf(craft.kind);
      const x = wingLook[0] - wing[0];
      const y = wingLook[1] - wing[1];
      const z = wingLook[2] - wing[2];
      const yaw = Math.atan2(x, -z) + seeing.yaw;
      const pitch = clamp(Math.atan2(y, Math.hypot(x, z)) + seeing.pitch, -85 * DEG, 85 * DEG);
      direction(local, yaw, pitch);
      for (let c = 0; c < 3; c++) {
        forward[c] = axes[c]! * local[0]! + axes[3 + c]! * local[1]! + axes[6 + c]! * local[2]!;
        up[c] = axes[3 + c]!;
      }
      toWorld(eye, craft, wing[0], wing[1], wing[2]);
      // A tip that reaches into a wall: come in towards the aircraft, which is in the open.
      for (let i = 0; i < 8 && city.top(eye[0]!, eye[2]!) + 0.3 > eye[1]!; i++)
        for (let c = 0; c < 3; c++) eye[c] = position[c]! + (eye[c]! - position[c]!) * 0.7;
      eye[1] = Math.max(eye[1]!, floorAt(city, eye[0]!, eye[2]!));
      camera.fov = clamp((60 * DEG) / seeing.zoom, 20 * DEG, 90 * DEG);
      camera.near = 0.3;
      aimUp(camera, eye, forward, up);
    },
  };
}
