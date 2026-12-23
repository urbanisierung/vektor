import type { Camera } from "@vektor/engine";
import { type Craft, toWorld } from "./craft";
import type { World } from "./index";

/** `?cam=x,y,z&look=x,y,z`: stands still in the aircraft's axes; `&inside=1`: that is the cockpit. For stills. */
function createFixed(camera: Camera, craft: Craft, params: URLSearchParams) {
  const eye = params.get("cam")!.split(",").map(Number) as [number, number, number];
  const look = (params.get("look") ?? "0,0,0").split(",").map(Number) as [number, number, number];
  const inside = params.has("inside");
  const at = new Float64Array(3);
  camera.fov = (Number(params.get("fov") ?? 45) * Math.PI) / 180;
  camera.near = inside ? 0.05 : 0.2;
  const far = look.map((v, c) => eye[c]! + (v - eye[c]!) * 500) as [number, number, number];
  return {
    update(_dt: number): void {
      craft.view.inside = inside;
      craft.view.eye.set(eye);
      toWorld(at, craft, ...eye);
      camera.position.set(at);
      toWorld(at, craft, ...far);
      camera.target.set(at);
      camera.roll = -craft.bank;
    },
  };
}

/** From behind and a little above; swings after the aircraft. Plain, see docs/plan/hudson/aircraft.md. */
export function createCamera({ engine: { camera }, params }: World, craft: Craft) {
  if (params.has("cam")) return createFixed(camera, craft, params);
  const { axes, position } = craft;
  const smooth = new Float32Array(3);
  camera.fov = 1;
  camera.near = 0.3;
  let begun = false;
  return {
    update(dt: number): void {
      const follow = begun ? 1 - Math.exp(-dt * 4) : 1;
      begun = true;
      for (let c = 0; c < 3; c++) {
        const forward = -axes[6 + c]!;
        smooth[c] = smooth[c]! + (forward - smooth[c]!) * follow;
        const up = c === 1 ? 1 : 0;
        camera.position[c] = position[c]! - smooth[c]! * 12 + up * 3;
        camera.target[c] = position[c]! + forward * 30 + up * 1;
      }
      camera.roll = craft.bank * -0.35;
    },
  };
}
