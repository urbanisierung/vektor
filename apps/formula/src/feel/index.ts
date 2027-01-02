/** Speed in the stomach: hands, cameras, and what the tyres throw up. */
import { Car, CAR_STRIDE, Own, OWN_AT } from "@vektor/formula-wasm";
import { chaseCamera, cockpitCamera, type Followed, mountCamera, type Watch } from "@vektor/racing";
import type { Controls } from "@vektor/shell";
import { EYE } from "../cars/places";
import type { Part, Stage, View } from "../part";
import { createControls, type Inputs } from "./controls";
import { createLane } from "./lane";
import { createHeat } from "./heat";
import { createHubs } from "./hubs";
import { prefs } from "./prefs";
import { createThrower } from "./thrown";

export { prefs, savePrefs } from "./prefs";

/** In the order of the C key. */
export const CAMERAS = ["chase", "cockpit", "pod", "nose"] as const satisfies View["camera"][];
type Ours = (typeof CAMERAS)[number];

export interface Feel extends Part {
  controls(out: Controls): void;
  /** For the settings: which device was used last, and the wheel to be taught. */
  readonly inputs: Inputs;
}

export function createFeel(stage: Stage): Feel {
  const { engine, sim, view, road, session, still } = stage;
  const hubs = createHubs();
  const cameras: Record<Ours, Watch> = {
    chase: chaseCamera({
      back: 5.2,
      up: 1.55,
      fov: 50,
      fovFast: 66,
      fast: 90,
      weight: true,
      ride: { hz: 5, damping: 0.5, gain: 0.35 },
    }),
    // z is back there, ahead here.
    cockpit: cockpitCamera({
      eye: [EYE[0], EYE[1], -EYE[2]],
      fov: 64,
      neck: true,
      ride: { hz: 6, damping: 0.35, gain: 0.5 },
    }),
    // Lenses as television has them: one angle at any speed, on a bracket that rings.
    pod: mountCamera({
      eye: [0, 0.86, -0.35],
      fov: 58,
      fovFast: 58,
      fast: 90,
      down: 0.12,
      ride: { hz: 12, damping: 0.14, gain: 0.8 },
    }),
    // A hand above the skin, between the front wheels.
    nose: mountCamera({
      eye: [0, 0.42, 1.35],
      fov: 64,
      fovFast: 64,
      fast: 90,
      down: 0.05,
      ride: { hz: 14, damping: 0.12, gain: 1 },
    }),
  };
  const car: Required<Followed> = {
    pos: new Float32Array(3),
    rot: new Float32Array(4),
    vel: new Float32Array(3),
    steer: 0,
    rough: 0,
    hit: 0,
    gaze: 0,
    shake: 1,
    hubs: hubs.speed,
    floor: 0,
  };
  const nextCamera = (): void => {
    if (view.air !== "own") return;
    view.camera = CAMERAS[(CAMERAS.indexOf(view.camera as Ours) + 1) % CAMERAS.length]!;
  };
  const inputs = createControls(stage, nextCamera);
  const lane = createLane(road);
  const { tier } = engine.context.quality;
  const thrower = createThrower(
    engine.effects,
    sim,
    tier === "phone" ? 0.4 : tier === "low" ? 0.6 : 1,
  );
  const heat = createHeat(engine.lens, sim);

  return {
    inputs,
    controls: inputs.update,
    update(dt, _, cues) {
      const { floats } = sim;
      const o = view.car * CAR_STRIDE;
      inputs.rumble(dt, cues);
      const { felt } = inputs;
      for (let k = 0; k < 3; k++) {
        car.pos[k] = floats[o + Car.pos + k]!;
        car.vel[k] = floats[o + Car.vel + k]!;
      }
      for (let k = 0; k < 4; k++) car.rot[k] = floats[o + Car.rot + k]!;
      // Of the others, and on the tape, only the wheels are known.
      const live = view.air === "own";
      car.steer = live ? floats[OWN_AT + Own.steer]! : floats[o + Car.steer]!;
      // Kerbs and the floor come through the springs. Grass and gravel are smooth to the sim: for them it is said here.
      hubs.update(floats, view.car, dt, live);
      car.floor = floats[o + Car.floor]!;
      car.rough = live ? felt.rough : 0;
      car.hit = live ? felt.hit : 0;
      car.shake = prefs.shake;
      const s = floats[o + Car.s]!;
      const speed = floats[o + Car.speed]!;
      if (speed > 5) {
        const ahead = lane.bearing(s + 8 + 0.8 * speed) - Math.atan2(car.vel[0]!, -car.vel[2]!);
        car.gaze = Math.atan2(Math.sin(ahead), Math.cos(ahead));
      } else car.gaze = 0;
      const { camera, effects, lens } = engine;
      if (view.camera !== "tv") {
        cameras[view.camera].update(camera, car, dt, view.back, view.calm);
        if (view.camera === "chase") lane.keep(camera.position, s);
      }
      // From 100 km/h on, all of it at 300; whoever films from beside the road does without.
      const rush =
        view.calm || view.camera === "tv" ? 0 : Math.min(1, Math.max(0, speed - 28) / 55);
      lens.rush = rush * prefs.blur;
      heat.update(camera.position);
      if (session.paused && !still) return;
      if (still && dt > 0) effects.undrawn(dt);
      thrower.update(dt, cues, camera.position);
    },
  };
}
