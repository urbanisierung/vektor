/** Pictures without a player: `case=letter&at_node=stamped&items=letter,stamp&shot=...`. */
import { type Engine, isLean } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { type CaseId, CASES, loadCase, loadMinistry } from "./cases";
import { begin, doors } from "./rules/play";
import { Cast } from "./hero/actor";
import type { Kind } from "./hero/body";
import { createWorld } from "./world";

export async function createStill(engine: Engine): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const name = params.get("case") ?? "ministry";
  const c = CASES.includes(name as CaseId) ? loadCase(name as CaseId) : loadMinistry();
  const world = await createWorld(engine, c, name, Number(params.get("texels")) || undefined);
  const node = params.get("node") ?? c.start;
  const state = begin(c);
  state.tokens[0]!.at = node;
  state.tokens[0]!.ready = params.has("ready");
  state.bag[c.pool] = params.get("items")?.split(",") ?? [];
  const redrawn = params.get("redrawn")?.split(":");
  if (redrawn) state.targets[redrawn[0]!] = redrawn[1]!;
  world.state(state, true);
  world.doors(doors(c, state, state.tokens[0]!));
  const place = world.plan.places.get(node)!;
  const { camera, lens } = engine;
  // Somebody who stands or, with `run`, runs on the spot: `who=hare,fox`.
  const cast = new Cast(engine, world.kit, isLean(engine.context.quality.tier));
  const who = (params.get("who") ?? "hare").split(",").map((kind, i) => {
    const actor = cast.join(
      kind as Kind,
      i % 2 ? 0x2aa79a : undefined,
      i % 2 ? [0.6, 4, 3.2] : undefined,
    );
    actor.visible = true;
    actor.speed = Number(params.get("run") ?? 0);
    actor.put(
      place.x + i * 1.3,
      place.y,
      place.z + Number(params.get("dz") ?? 0),
      (Number(params.get("face") ?? 0) * Math.PI) / 180,
    );
    const deed = params.get("deed");
    if (deed) actor.act(deed as never);
    return actor;
  });
  return {
    controls() {},
    update({ dt, time }) {
      for (const actor of who) actor.update(dt, 5);
      world.update(dt, time, place.x, place.z);
      const view = params.get("shot");
      camera.near = 0.15;
      camera.fov = Number(params.get("fov") ?? 0.85);
      if (view === "above") {
        const { min, max } = world.plan;
        const aspect = innerWidth / innerHeight;
        const tall = Math.max(max[1] - min[1], (max[0] - min[0]) / aspect) + 12;
        camera.fov = 0.5;
        const h = tall / 2 / Math.tan(0.25);
        camera.position.set([(min[0] + max[0]) / 2, h, (min[1] + max[1]) / 2 + h * 0.02]);
        camera.target.set([(min[0] + max[0]) / 2, 0, (min[1] + max[1]) / 2]);
        lens.aperture = 0;
      } else {
        // `turn`: degrees around the place, from south; `far` metres away, `up` metres over it.
        const a = (Number(params.get("turn") ?? 25) * Math.PI) / 180;
        const far = Number(params.get("far") ?? 14);
        camera.position.set([
          place.x + Math.sin(a) * far,
          place.y + Number(params.get("up") ?? 6),
          place.z + Math.cos(a) * far,
        ]);
        camera.target.set([
          place.x + Number(params.get("side") ?? 0),
          place.y + Number(params.get("aim") ?? 1),
          place.z,
        ]);
        lens.aperture = 0;
      }
    },
  };
}
