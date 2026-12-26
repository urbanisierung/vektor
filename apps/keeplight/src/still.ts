/** Pictures without a player: an island half remembered, one that is new, and the bird over them. */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { PER_ISLAND } from "./cards/set";
import { createBird } from "./fly/bird";
import { createChase } from "./fly/camera";
import type { FlightSim } from "./fly/flight";
import { createWorld } from "./world";
import { FLAME, type Shown } from "./world/lamps";
import { SITES } from "./world/sites";

/** `?texels=128` paints coarse surfaces, `isles=3` fewer islands, `at=x,y,z,degrees` puts the bird somewhere. */
export async function createStill(
  engine: Engine,
  sim: FlightSim,
  ground: { height(x: number, z: number): number },
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const world = await createWorld(engine, Number(params.get("texels")) || undefined);
  ground.height = world.height;
  const isles = Number(params.get("isles") ?? 8);
  for (let site = 0; site < Math.min(isles, SITES.length); site++) {
    const known = [0.85, 0.35, 0.6, 0.1][site % 4]!;
    const lamps = Array.from({ length: PER_ISLAND }, (_, i): Shown => {
      const glow = known + 0.5 * Math.sin(i * 2.3 + site);
      return { glow: Math.max(0, Math.min(1, glow)), ember: i % 13 === 5 };
    });
    world.show(site, lamps, false);
    lamps.forEach((l, i) => {
      if (l.glow > 0.12 || world.calls.count > 24) return;
      const { x, y, z } = world.spot(site, i);
      world.calls.places.set([x, y, z], world.calls.count++ * 3);
    });
  }
  world.stars.show(["a", "bc", "def"]);
  const bird = createBird(engine);
  bird.write(params.get("write") ?? "to remember");
  const chase = createChase(engine, world.height);
  chase.aspect = innerWidth / innerHeight;
  const at = params.get("bird")?.split(",").map(Number) ?? [
    SITES[0]!.x - 70,
    22,
    SITES[0]!.z + 78,
    -42,
  ];
  sim.place(at[0]!, at[1]!, at[2]!, ((at[3] ?? 0) * Math.PI) / 180);
  const rest = params.get("rest");
  if (rest !== null) {
    const lamp = world.spot(0, Number(rest));
    sim.place(lamp.x + 6.5, lamp.y + FLAME + 0.6, lamp.z + 3, 1.15);
    sim.hold(lamp.x + 6.5, lamp.y + FLAME + 0.6, lamp.z + 3, 1.15);
    chase.look = { x: lamp.x, y: lamp.y + FLAME, z: lamp.z };
    chase.covered = Number(params.get("covered") ?? 0);
  }
  chase.cut();
  return {
    controls() {},
    update({ dt, time }) {
      world.update(dt, time);
      chase.update(sim.floats, dt);
      bird.update(sim.floats, dt);
    },
  };
}
