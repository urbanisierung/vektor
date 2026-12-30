/** Pictures without a player. `put=x,y` puts the hero there, `boil`, `texels=256`, `free=1` keeps a view's lens. */
import { type Engine, isLean } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import type { KettleSim } from "./core/sim";
import { S } from "./core/world";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: KettleSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const { world, shown } = sim;
  const { state } = world;
  const scene = await createScene(engine, world, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, world, world.level, isLean(engine.context.quality.tier));
  const at = params.get("put")?.split(",").map(Number);
  if (at) [state[S.x], state[S.y]] = [at[0]!, at[1]!];
  if (params.has("boil")) state[S.boil] = 400;
  if (params.has("water")) state[S.water] = Number(params.get("water"));
  /** `with=vx:9,on:1` holds places of the state, for pictures of a pose. */
  const held = (params.get("with") ?? "")
    .split(",")
    .filter(Boolean)
    .map((p) => p.split(":") as [keyof typeof S, string]);
  let first = true;
  return {
    controls() {},
    update({ dt, time }) {
      for (const [key, value] of held) state[S[key]] = Number(value);
      for (const event of world.events!) scene.show(event);
      world.events!.length = 0;
      const canvas = document.getElementById("view")!;
      if (first) eye.cut();
      first = false;
      eye.update(dt, shown.x, shown.y, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time, shown.x, shown.y, eye.x, eye.y);
      if (params.has("fov")) engine.camera.fov = Number(params.get("fov"));
      if (params.has("eye")) {
        const n = `${params.get("eye")},${params.get("at")}`.split(",").map(Number);
        engine.lens.focus = Math.hypot(n[0]! - n[3]!, n[1]! - n[4]!, n[2]! - n[5]!);
        engine.lens.aperture = Number(params.get("aperture") ?? 0.03);
      }
    },
  };
}
