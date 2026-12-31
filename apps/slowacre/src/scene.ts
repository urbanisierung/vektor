/** Everything that is seen, out of the rules' state. */
import { type Engine } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import type { FarmSim } from "./core/sim";
import { LEGS } from "./core/tuning";
import { createDrift } from "./look/drift";
import { createFarm, type Farm } from "./look/farm";
import { createHob, type Hob } from "./look/hob";
import { Kit } from "./look/kit";
import { type Land, metresOf, shapeLand } from "./look/land";
import { createNature } from "./look/nature";
import { createSky, type Sky } from "./look/sky";
import { createTortoise, type Mood, type Tortoise } from "./look/tortoise";

export interface Scene {
  readonly kit: Kit;
  readonly tortoise: Tortoise;
  readonly sky: Sky;
  readonly farm: Farm;
  readonly hob: Hob;
  readonly land: Land;
  /** The land of the road that she is on is there: until then a map or the night should cover it. */
  readonly there: boolean;
  /** Metres along the way, as shown. */
  readonly metres: number;
  /** Starts to make the land that is needed, if it is another. */
  travel(): Promise<void>;
  /** Everything at once where it belongs: after a night, after loading. */
  cut(): void;
  mood: Mood | null;
  update(dt: number, time: number): void;
}

const seedOfRoad = (sim: FarmSim): number => {
  const { s } = sim.world;
  return (s.seed * 31 + s.round * 977 + sim.world.leg * 131 + 7) % 1_000_003;
};
export async function createScene(engine: Engine, sim: FarmSim, texels?: number): Promise<Scene> {
  const kit = new Kit(engine, texels);
  const pause = breathe;
  const make = (): Promise<Land> => shapeLand(sim.world.place, seedOfRoad(sim), kit.lean, sim.world.leg === LEGS - 1, { pause }); // prettier-ignore
  let key = seedOfRoad(sim);
  let land = await make();
  const nature = await createNature(kit, land);
  await nature.show(land);
  const tortoise = await createTortoise(kit);
  await breathe();
  const farm = await createFarm(kit, sim);
  const drift = await inTurn(() => createDrift(kit));
  const hob = await createHob(kit);
  hob.show(land);
  const sky = await inTurn(() => createSky(engine));
  await kit.ready;
  let [cut, there] = [true, true];
  let walked = metresOf(land, sim.world.s.miles, sim.world.onRoad.miles);
  let making: Promise<void> | null = null;

  const scene: Scene = {
    kit,
    tortoise,
    sky,
    farm,
    hob,
    get land() {
      return land;
    },
    get there() {
      return there && key === seedOfRoad(sim);
    },
    get metres() {
      return walked;
    },
    mood: null,
    travel() {
      if (key === seedOfRoad(sim)) return making ?? Promise.resolve();
      there = false;
      key = seedOfRoad(sim);
      const mine = key;
      making = (async () => {
        const next = await make();
        if (mine !== key) return;
        await nature.show(next);
        land = next;
        hob.show(land);
        there = true;
        cut = true;
        making = null;
      })();
      return making;
    },
    cut() {
      cut = true;
    },
    update(dt, time) {
      const { world } = sim;
      const { s } = world;
      sky.update(land.place, s.weather, s.hour, s.day);
      const to = metresOf(land, s.miles, world.onRoad.miles);
      if (cut) walked = to;
      // The rules go in steps, she goes evenly.
      else walked += (to - walked) * (1 - Math.exp(-dt * 6));
      const mood: Mood =
        scene.mood ??
        (s.hour > 20.6 || s.arrived
          ? "sleep"
          : world.walking
            ? "walk"
            : s.market || s.resting || s.pace === 0
              ? Math.sin(time * 0.05 + s.day) > -0.2
                ? "graze"
                : "rest"
              : world.atFork
                ? "look"
                : "rest");
      tortoise.update(dt, time, land, walked, world.lean, mood, cut);
      engine.lights.count = 0;
      farm.update(dt, time, cut);
      hob.update(time);
      drift.update(land.place, s.weather, s.hour, time, engine.camera.position);
      kit.flush();
      cut = false;
    },
  };
  return scene;
}
