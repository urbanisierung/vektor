import { addLight, type Engine, LightKind } from "@vektor/engine";
import { flag, Hero, HeroBit, type Valley, World as Words } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../game";
import type { Story } from "../story";
import type { World } from "../story/runner";
import { TALKS } from "../story/texts";
import { createMaterials } from "./actor";
import { createCrowd, groundOf } from "./crowd";
import { bone } from "./skeleton";
import { createTam } from "./tam";
import type { Around } from "./villager";

/** Candles are lit at midnight; only the nearest shine. */
const CANDLES = 6;

/** Tam and everybody else. `still`: all bodies are there from the first picture on. */
export function createPeople(
  engine: Engine,
  sim: Sim,
  valley: Valley,
  story: Pick<Story, "busy">,
  still = false,
): Part {
  const materials = createMaterials(engine);
  const tam = createTam(engine, materials, { ground: groundOf(valley).under, ray: valley.ray });
  const world: World = {
    has: (f) => flag(sim, f),
    get hour() {
      return sim.words[Words.to]!;
    },
    get lamp() {
      return sim.floats[Hero.lamp]! > 0;
    },
  };
  const crowd = createCrowd(engine, materials, valley, TALKS, world, still);
  const around: Around = {
    dt: 0,
    time: 0,
    tam: tam.rig.at.subarray(bone("head") * 3, bone("head") * 3 + 3),
    light: tam.light,
    lamp: false,
    busy: false,
    midnight: false,
  };
  return {
    update(dt, time) {
      const { floats } = sim;
      tam.update(floats, dt, time);
      engine.lights.count = 0;
      around.dt = dt;
      around.time = time;
      around.lamp = floats[Hero.lamp]! > 0;
      around.busy = story.busy;
      if (around.lamp || floats[Hero.bits]! & HeroBit.lampSet) shine(engine, LAMP, tam.light, 0);
      crowd.update(around);
      if (!around.midnight) return;
      let lit = 0;
      for (const { who, held } of crowd.places) {
        const flame = who?.flame;
        if (!flame || held || lit === CANDLES) continue;
        if (Math.hypot(flame[12]! - around.tam[0]!, flame[14]! - around.tam[2]!) > 40) continue;
        shine(engine, CANDLE, flame.subarray(12, 15), 0.17);
        lit++;
      }
    },
  };
}

type Lamp = Parameters<typeof addLight>[1] & { position: [number, number, number] };
function shine(engine: Engine, lamp: Lamp, at: Float32Array, up: number): void {
  lamp.position[0] = at[0]!;
  lamp.position[1] = at[1]! + up;
  lamp.position[2] = at[2]!;
  addLight(engine.lights, lamp);
}
const at = (): [number, number, number] => [0, 0, 0];
const LAMP: Lamp = {
  kind: LightKind.point,
  position: at(),
  direction: [0, -1, 0],
  color: [9, 5.2, 2.2],
  range: 14,
};
const CANDLE: Lamp = { ...LAMP, position: at(), color: [1.6, 0.85, 0.32], range: 6 };
