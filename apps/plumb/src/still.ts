/**
 * Pictures without a player. `after=5` plays the first five orders of the way (`core/route.ts`), `ticks=60` more steps then, `u=-1` where
 * Pim stands, `held=0` what Pim carries, `cut`, `lit=4` seconds after the lamp was lit.
 */
import { type Engine, isLean } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { follow, ROUTE } from "./core/route";
import type { PlumbSim } from "./core/sim";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: PlumbSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const { world, shown } = sim;
  const more = follow(world, ROUTE.slice(0, Number(params.get("after") ?? 0)));
  for (let i = 0; i < 6000 && more(); i++) sim.step();
  for (let i = 0; i < Number(params.get("rest") ?? 0); i++) sim.step();
  if (params.has("u")) world.u = Number(params.get("u"));
  if (params.has("face")) world.face = Number(params.get("face"));
  if (params.has("lit")) world.done = Number(params.get("lit")) * 60;
  sim.step();
  const scene = await createScene(engine, world, shown, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, world, shown, isLean(engine.context.quality.tier));
  // Poses and the sail take time to get there.
  sim.view(1);
  const past = Number(params.get("rest") ?? 0) + 40;
  for (let i = 0; i < past; i++) scene.update(1 / 60, i / 60);
  return {
    controls() {},
    update({ dt, time }) {
      for (const event of world.events) scene.show(event);
      world.events.length = 0;
      const canvas = document.getElementById("view")!;
      eye.cut();
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
      if (!params.has("from")) return;
      const n = `${params.get("from")},${params.get("to")}`.split(",").map(Number);
      const o = params.has("pim") ? [shown.x, shown.y, 0.95] : [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        engine.camera.position[k] = n[k]! + o[k]!;
        engine.camera.target[k] = n[k + 3]! + o[k]!;
      }
      engine.camera.fov = Number(params.get("fov") ?? 0.6);
      engine.lens.focus = Math.hypot(n[0]! - n[3]!, n[1]! - n[4]!, n[2]! - n[5]!);
      engine.lens.aperture = Number(params.get("aperture") ?? 0.03);
    },
  };
}
