/**
 * Pictures without a player: `loop=5&at=900` is the sixth loop after 15 seconds, played by the bot. `seed`, `hour`, `keeper`, `arm=thread`
 * (every self takes it), `phase=back|gear|arm`, `home`: the camera of the menu, `on=2`: the camera from near self 2, with `from=x,y,z`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { autoplay, think } from "./core/bot";
import { Chance } from "./core/chance";
import type { NightSim } from "./core/sim";
import { KEEPERS, type KeeperName, type Weapon, WEAPONS } from "./core/tuning";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: NightSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const asked = params.get("keeper") ?? "ines";
  const keeper = (asked in KEEPERS ? asked : "ines") as KeeperName;
  const arm = params.get("arm") as Weapon | null;
  const seed = n("seed", 1000);
  sim.begin({ seed, hour: n("hour", 1), keeper, weapons: arm ? [arm] : WEAPONS });
  const { world } = sim;
  const chance = new Chance(seed + 5);
  const phase = params.get("phase") ?? "loop";
  const [loop, at] = [n("loop", 0), n("at", 600)];
  const there = (): boolean =>
    world.loop >= loop && world.phase === phase && (phase !== "loop" || world.tick >= at);
  for (let i = 0; i < 40_000 && !there(); i++) {
    // Such a picture has to be reached: nothing puts the flame out.
    if (!params.has("fair") && phase === "loop") {
      world.flame = Math.max(world.flame, world.mostFlame * 0.6);
      world.hearts = Math.max(world.hearts, 2);
    }
    autoplay(world, () => chance.next());
  }
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  scene.keeper = keeper;
  const eye = createEye(engine, sim);
  eye.home = params.has("home");
  if (!params.has("still")) sim.before = () => think(world);
  sim.view(1);
  const canvas = document.getElementById("view")!;
  for (let i = 0; i < 200; i++) eye.update(0.1, 0, canvas.clientWidth / canvas.clientHeight);
  return {
    controls() {},
    update({ dt, time }) {
      for (let i = 0; i < world.eventCount; i++) scene.show(world.events[i]!);
      world.eventCount = 0;
      scene.update(dt, time);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      const near = world.selves.at(n("on", -1));
      const from = (params.get("from") ?? "").split(",").map(Number);
      if (!params.has("on") || !near || from.length !== 3) return;
      engine.camera.target.set([near.x, 0.6, near.y]);
      engine.camera.position.set([near.x + from[0]!, 0.6 + from[1]!, near.y + from[2]!]);
      engine.lens.focus = Math.hypot(...from);
      engine.lens.aperture = 0.03;
    },
  };
}
