/**
 * Pictures without a player: `at=x,z,yaw` where the founder stands (then the view keeps its own light), `shot=<view>`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { Pilot, SKILLS, Traveller } from "./core/bot";
import type { Doing } from "./core/foe";
import { CRADLES, type Post } from "./core/map";
import { freshProgress } from "./core/progress";
import type { KnellSim } from "./core/sim";
import { type Kind, type Move, SWINGS } from "./core/tuning";
import type { Act } from "./core/world";
import { createScene } from "./scene";
import { VIEWS } from "./views";

/**
 * `who=verger:0:5,canon:1:-3`: foes in a row before `on`, each with a blow and the ticks to its toll (or `verger:hushed`).
 * `act=light:15`: the founder in the middle of something. `ticks=`: the shell steps that often first.
 */
export async function createStill(engine: Engine, sim: KnellSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const view = VIEWS[params.get("shot") ?? ""];
  const [x = 0, z = -15, yaw = 180] = params.has("on") ? params.get("on")!.split(",").map(Number) : view ? [(view.eye[0] + view.at[0]) / 2, (view.eye[2] + view.at[2]) / 2] : []; // prettier-ignore
  const turn = (yaw * Math.PI) / 180;
  let who = params.get("who")?.split(",") ?? [];
  const gap = n("gap", 1.7);
  const ahead = n("ahead", 3);
  let act = params.get("act")?.split(":");
  let head = params.get("head");
  const begin = (): void => {
    const posts = who.map((w, i): Post => {
      const side = (i - (who.length - 1) / 2) * gap;
      return { kind: w.split(":")[0] as Kind, x: x + Math.sin(turn) * ahead - Math.cos(turn) * side, z: z + Math.cos(turn) * ahead + Math.sin(turn) * side, yaw: turn + Math.PI + n("turned", 0) }; // prettier-ignore
    });
    const progress = freshProgress();
    progress.lit = CRADLES.map((c) => c.id);
    if (head) progress.head = head as typeof progress.head;
    if (params.has("stilled"))
      progress.stilled = params.get("stilled")!.split(",") as typeof progress.stilled;
    sim.begin({
      mode: "story",
      seed: n("seed", 1),
      progress,
      start: [x, z, turn],
      ...(who.length ? { posts } : {}),
    });
  };
  begin();
  const hold = (): void => {
    const { world } = sim;
    world.foes.forEach((f, i) => {
      const [, blow, left] = who[i]?.split(":") ?? [];
      if (blow === undefined) return;
      if (Number.isNaN(Number(blow))) {
        f.doing = blow as Doing;
        f.t = Number(left ?? 40);
        f.long = 200;
        return;
      }
      f.blow = Number(blow);
      f.pace = 1;
      const l = Number(left ?? 20);
      f.doing = l > 0 ? "wind" : l > -6 ? "strike" : "rest";
      f.t = l > 0 ? f.toll - l : l > -6 ? -l : -l - 6;
    });
    if (!act) return;
    const [what, t] = [act[0]!, Number(act[1] ?? 0)];
    world.t = t;
    if (what in SWINGS) {
      world.act = "swing";
      world.move = what as Move;
      Object.assign(world.swing, SWINGS[world.move]);
      world.charge = Number(act[2] ?? 0);
    } else world.act = what as Act;
    if (what === "dodge") world.vx = 0.13;
  };
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  if (params.get("bot") === "here") {
    // Fights whoever is near the place that it was put to.
    const pilot = new Pilot(sim.world, SKILLS.good, 7);
    const home = { x, z };
    sim.before = () => pilot.think(home);
  } else if (params.has("bot")) {
    const pilot = new Traveller(sim.world, SKILLS.good, 7);
    sim.before = () => pilot.think();
  }
  const last: [number, number] = [1e9, 0];
  let marked = sim.says;
  return {
    controls() {},
    update({ dt, time }) {
      if (marked !== sim.says) {
        // `shot=<view>@verger:0:5+canon;light:12;maul`: other people, another act, another head, in the same place.
        marked = sim.says;
        const [foes = "", does, tool] = marked.split(";");
        who = foes ? foes.split(/[+ ]/) : [];
        act = does ? does.split(":") : undefined;
        head = tool ?? head;
        begin();
      }
      sim.world.eventCount = 0;
      if (who.length > 0 || act) {
        hold();
        // Bodies get to where they would be in the middle of it.
        for (let i = 0; i < 12; i++) scene.stage.update(1 / 60, time);
      }
      const { position } = engine.camera;
      // Another view: its light is there at once.
      if (Math.hypot(position[0]! - last[0], position[2]! - last[1]) > 5) scene.cut();
      last[0] = position[0]!;
      last[1] = position[2]!;
      // The air is that of where the founder stands, if the view is anywhere near.
      const near = Math.hypot(position[0]! - sim.world.x, position[2]! - sim.world.z) < 40;
      scene.update(dt, time, params.has("on") && near ? undefined : position);
    },
  };
}
