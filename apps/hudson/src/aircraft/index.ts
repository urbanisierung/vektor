/** The three machines, their cockpits and the cameras. docs/plan/hudson/aircraft.md */
import type { Engine, MaterialTextures } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Weather } from "../weather";
import { createCamera } from "./camera";
import { type Craft, createCraft } from "./craft";
import { createKite } from "./kite";
import { createCabin } from "./kite/cabin";
import { createRig, type Rig } from "./rig";

export interface World {
  engine: Engine;
  sim: Sim;
  city: City;
  weather: Readonly<Weather>;
  textures: MaterialTextures;
  params: URLSearchParams;
  /** The photo mode stops time with it. */
  session?: { paused: boolean };
  /** What covers the land, see `Area` in packages/newyork: for moving maps. */
  cover?: Uint8Array;
}
/** What a machine is made with. */
export interface Making extends World {
  craft: Craft;
  rig: Rig;
}

/** `update` runs once per frame, after `sim.view` and before every other part. */
export function createAircraft(world: World) {
  const { engine, sim, weather } = world;
  const { craft, read } = createCraft(sim, weather);
  const camera = createCamera(world, craft);
  const rig = createRig(engine, craft);
  const making: Making = { ...world, craft, rig };
  // Outside, then the cabin; both on one rig.
  const parts = [createKite(making), createCabin(making)];
  // Seconds that the photo mode has held the clock.
  let held = 0;
  return {
    craft,
    camera,
    update(dt: number, time: number): void {
      if (camera.frozen) held += dt;
      read(camera.frozen ? 0 : dt, time - held);
      camera.update(dt);
      for (const part of parts) part.update();
      rig.update();
    },
  };
}
