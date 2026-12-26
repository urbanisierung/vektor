/** Speed in the stomach: hands, cameras, and what the tyres throw up. */
import { createDevices } from "@vektor/engine";
import { Button, Car, CAR_STRIDE, Own, OWN_AT } from "@vektor/formula-wasm";
import { chaseCamera, cockpitCamera, createHands, type Followed } from "@vektor/racing";
import type { Controls } from "@vektor/shell";
import type { Part, Stage, View } from "../part";

/** In the order of the C key. */
export const CAMERAS = ["chase", "cockpit"] as const satisfies readonly View["camera"][];

export interface Feel extends Part {
  controls(out: Controls): void;
}

export function createFeel({ engine, sim, view }: Stage): Feel {
  const cameras = {
    chase: chaseCamera({ back: 5.4, up: 1.75, fov: 50, fovFast: 66, fast: 90 }),
    cockpit: cockpitCamera({ eye: [0, 0.42, 0.05], fov: 62 }),
  };
  const car: Followed = {
    pos: new Float32Array(3),
    rot: new Float32Array(4),
    vel: new Float32Array(3),
    steer: 0,
  };
  const hands = createHands();
  const devices = createDevices();
  const key = (...codes: string[]): number =>
    codes.some((code) => devices.keys.has(code)) ? 1 : 0;
  addEventListener("keydown", (e) => {
    if (e.repeat || e.code !== "KeyC") return;
    view.camera = CAMERAS[(CAMERAS.indexOf(view.camera as "chase") + 1) % CAMERAS.length]!;
  });

  return {
    controls(out) {
      const pad = devices.gamepad();
      const steer = key("ArrowRight", "KeyD") - key("ArrowLeft", "KeyA");
      const pedal = key("ArrowUp", "KeyW") - key("ArrowDown", "KeyS");
      const speed = sim.floats[view.car * CAR_STRIDE + Car.speed]!;
      const stick = pad?.axes[0] ?? 0;
      const pull = (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0);
      const keys = !!(steer || pedal) || (Math.abs(stick) < 0.06 && Math.abs(pull) < 0.03);
      hands.update(keys ? steer : stick, keys ? pedal : pull, keys, speed, 1 / 60);
      out.x = hands.steer;
      out.y = hands.pedal;
      const on = (i: number): number => (pad?.buttons[i]?.pressed ? 1 : 0);
      out.buttons =
        (key("Space") || on(0)) * Button.push +
        (key("ShiftLeft") || on(3)) * Button.wings +
        (key("KeyE") || on(5)) * Button.up +
        (key("KeyQ") || on(4)) * Button.down;
      view.back = key("KeyB") > 0 || on(1) > 0;
    },
    update(dt) {
      const { floats } = sim;
      const o = view.car * CAR_STRIDE;
      for (let k = 0; k < 3; k++) {
        car.pos[k] = floats[o + Car.pos + k]!;
        car.vel[k] = floats[o + Car.vel + k]!;
      }
      for (let k = 0; k < 4; k++) car.rot[k] = floats[o + Car.rot + k]!;
      car.steer = floats[OWN_AT + Own.steer]!;
      if (view.camera === "tv") return;
      cameras[view.camera === "cockpit" ? "cockpit" : "chase"].update(
        engine.camera,
        car,
        dt,
        view.back,
        view.calm,
      );
    },
  };
}
