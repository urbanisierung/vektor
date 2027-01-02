/** Everything one sees, from the world and nothing else. */
import type { Engine } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import type { Region } from "./core/map";
import type { KnellSim } from "./core/sim";
import type { Happening } from "./core/world";
import { createAir } from "./look/air";
import { City } from "./look/city";
import { Kit, Model } from "./look/kit";
import { buildBeyond, buildLandmarks } from "./look/landmarks";
import { buildLights } from "./look/lights";
import { Props } from "./look/props";
import { createSigns } from "./look/signs";
import { createStage, type Stage } from "./look/stage";
import { createStuff } from "./look/stuff";
import { createWorks } from "./look/works";

export interface Scene {
  readonly stage: Stage;
  show(event: Happening): void;
  /** `from`: where the light is taken from, instead of from where the founder stands. */
  update(dt: number, time: number, from?: ArrayLike<number>): void;
  /** One is somewhere else at once. */
  cut(): void;
}
export async function createScene(engine: Engine, sim: KnellSim, texels?: number): Promise<Scene> {
  const kit = new Kit(engine, texels);
  const stuff = createStuff(kit);
  const city = new City(kit, stuff);
  const models = new Map<string, Model>();
  const of = (r: Region): Model => {
    // Pieces that the camera can leave out one by one.
    const [x, z] = r.disc ?? [(r.box![0] + r.box![2]) / 2, (r.box![1] + r.box![3]) / 2];
    const key = `${r.district} ${Math.round(x! / 45)} ${Math.round(z! / 45)}`;
    let m = models.get(key);
    if (!m) models.set(key, (m = new Model()));
    return m;
  };
  const props = new Props(city);
  await breathe();
  for (const _ of city.build(of)) await breathe();
  for (const _ of props.build(of)) await breathe();
  buildLights(city, of);
  await breathe();
  buildLandmarks(city, props, of);
  await breathe();
  for (const m of models.values()) {
    kit.place(m);
    await breathe();
  }
  buildBeyond(city);
  await breathe();
  const works = createWorks(kit, stuff, city.lamps);
  await breathe();
  const signs = createSigns(engine, kit);
  const stage = await createStage(engine, kit, stuff, sim, signs);
  const air = createAir(engine, city.lamps);
  await kit.ready;
  return {
    stage,
    show: (e) => stage.show(e),
    cut() {
      air.cut();
      engine.lens.cut = true;
    },
    update(dt, time, from) {
      engine.beams.count = 0;
      const { world } = sim;
      air.update(
        dt,
        time,
        from ? from[0]! : world.x,
        from ? from[2]! : world.z,
        engine.camera.position,
      );
      works.update(world, sim.alpha, dt, time);
      stage.update(dt, time);
      signs.update(world, sim.alpha, dt, time, engine.camera.position);
      kit.flush();
    },
  };
}
