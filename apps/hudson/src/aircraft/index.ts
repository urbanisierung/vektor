/** The three machines, their cockpits and the cameras. docs/plan/hudson/aircraft.md */
import type { Engine, MaterialTextures } from "@vektor/engine";
import { Aircraft, type City } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Weather } from "../weather";
import { createCamera } from "./camera";
import { type Craft, createCraft } from "./craft";
import { createEffects } from "./effects";
import { createHeron } from "./heron";
import { createKite } from "./kite";
import { createCabin } from "./kite/cabin";
import { createRig, type Rig } from "./rig";
import { createWasp } from "./wasp";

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

interface Machine {
  update(): void;
}
/** Outside, then the cabin; both on one rig. */
const MACHINES: Readonly<Record<number, (making: Making) => readonly Machine[]>> = {
  [Aircraft.light]: (making) => [createKite(making), createCabin(making)],
  [Aircraft.sea]: createHeron,
  [Aircraft.heli]: createWasp,
};

/** `update` runs once per frame, after `sim.view` and before every other part. */
export function createAircraft(world: World) {
  const { engine, sim, weather } = world;
  const { craft, read } = createCraft(sim, weather);
  const camera = createCamera(world, craft);
  const effects = createEffects(engine, craft);
  /** Each is built when it is first flown. */
  const built = new Map<number, { rig: Rig; parts: readonly Machine[] }>();
  let flown = -1;
  const board = (kind: number): void => {
    flown = kind;
    if (!built.has(kind)) {
      const rig = createRig(engine, craft);
      built.set(kind, { rig, parts: MACHINES[kind]!({ ...world, craft, rig }) });
    }
    for (const [other, { rig }] of built) {
      rig.shown = other === kind;
      if (other !== kind) rig.update();
    }
  };
  read(0, 0);
  board(craft.kind);
  // Seconds that the photo mode has held the clock.
  let held = 0;
  return {
    craft,
    camera,
    update(dt: number, time: number): void {
      if (camera.frozen) held += dt;
      read(camera.frozen ? 0 : dt, time - held);
      if (craft.kind !== flown) board(craft.kind);
      camera.update(dt);
      const { rig, parts } = built.get(flown)!;
      for (let i = 0; i < parts.length; i++) parts[i]!.update();
      rig.update();
      effects.update();
    },
  };
}
