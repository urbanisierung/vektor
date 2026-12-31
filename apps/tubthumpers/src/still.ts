/**
 * Pictures without a player: `tub=hotel&at=600` is ten seconds into a match of the computer. `size`, `skill`, `twist`, `seed`, `on=1`: the
 * camera behind boat 1, `view=both|goal|home`, `drill=walls`, `ball=ahead,up,side` of that boat, `from=x,y,z&to=x,y,z`: from the ball (`near=ball`), or ahead, up, side of a boat (`near=boat`).
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { minds } from "./core/bot";
import { Drill, drillOf } from "./core/drills";
import { clubOf } from "./core/league";
import type { TubSim } from "./core/sim";
import { BF } from "./core/tape";
import { type TubName, TUBS, type Twist, TWISTS } from "./core/tuning";
import { createEye, type View } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: TubSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const tub = (params.get("tub") ?? "rolltop") as TubName;
  const twist = (params.get("twist") ?? "none") as Twist;
  const [a, b] = [clubOf(params.get("a") ?? "backwash"), clubOf(params.get("b") ?? "plug")];
  const size = n("size", 2);
  let drill: Drill | null = null;
  // prettier-ignore
  sim.begin({ tub: tub in TUBS ? tub : "rolltop", twist: twist in TWISTS ? twist : "none", seed: n("seed", 5), seconds: 300, teams: [a.crew.slice(0, size), b.crew.slice(0, size)] });
  if (params.has("drill")) {
    drill = new Drill(drillOf(params.get("drill")!));
    sim.enter(drill.world);
  }
  sim.first = -1;
  sim.minds = minds(sim.world, Array.from({ length: 6 }, () => n("skill", 3)), n("seed", 5)); // prettier-ignore
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  const { world } = sim;
  await scene.dress(world.setup.tub, world.boats.map((o) => ({ boat: o.crew.boat, team: o.team })), { coats: [a, b], ball: "stripes" }); // prettier-ignore
  const eye = createEye(engine, sim);
  eye.view = (params.get("view") ?? "chase") as View;
  eye.side = n("side", 1);
  const step = (): void => {
    sim.step();
    drill?.step();
  };
  for (let i = 0; i < n("at", 420); i++) {
    if (i < n("at", 420) - 40) world.eventCount = 0;
    step();
  }
  const canvas = document.getElementById("view")!;
  const seat = n("on", 0);
  const xyz = (key: string): number[] => (params.get(key) ?? "").split(",").map(Number);
  // For a portrait the ball lies where it looks best: ahead, up and to the side of the boat.
  if (params.has("ball")) {
    const [ahead, up, side] = xyz("ball");
    const [boat, ball] = [world.boats[seat]!, world.balls[0]!];
    ball.x = boat.x + boat.fx * ahead! - boat.fz * side!;
    ball.y = boat.y + up!;
    ball.z = boat.z + boat.fz * ahead! + boat.fx * side!;
    ball.vx = ball.vy = ball.vz = 0;
    sim.tape.start(world);
  }
  sim.tape.read(sim.tape.end - 1);
  sim.first = seat;
  for (let i = 0; i < 80; i++) eye.update(0.05, n("time", 3), canvas.clientWidth / canvas.clientHeight, sim.tape.shown); // prettier-ignore
  sim.first = -1;
  return {
    controls() {},
    update({ dt, time }) {
      const shown = sim.tape.read(sim.tape.end - 2 + sim.alpha);
      for (let i = 0; i < world.eventCount; i++) scene.show(world.events[i]!);
      world.eventCount = 0;
      scene.clear = eye.view === "both";
      scene.update(dt, time, shown, drill?.marks ?? null);
      sim.first = seat;
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight, shown);
      sim.first = -1;
      const near = params.get("near");
      if (!near) return;
      const [f, t] = [xyz("from"), params.has("to") ? xyz("to") : [0, 0, 0]];
      const at = near === "ball" ? shown.balls : shown.boats.subarray(seat * BF);
      // Ahead, up and to the side of a boat; of a ball simply x, y, z.
      const [hx, hz] = near === "ball" ? [1, 0] : [at[3]!, at[5]!];
      engine.camera.position.set([at[0]! + hx * f[0]! - hz * f[2]!, at[1]! + f[1]!, at[2]! + hz * f[0]! + hx * f[2]!]); // prettier-ignore
      engine.camera.target.set([at[0]! + hx * t[0]! - hz * t[2]!, at[1]! + t[1]!, at[2]! + hz * t[0]! + hx * t[2]!]); // prettier-ignore
      engine.lens.focus = Math.hypot(f[0]! - t[0]!, f[1]! - t[1]!, f[2]! - t[2]!);
      engine.lens.aperture = n("open", 0.03);
    },
  };
}
