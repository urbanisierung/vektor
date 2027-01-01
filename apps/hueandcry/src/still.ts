/**
 * Pictures without a player: `at=x,z` on the map, `hour=21`, `rain=1`, `ticks=300` of the city by itself, `car=van&paint=red`, `yaw=0..360`,
 * `coat=red`, `high=60`, `heat=60` for police on one's heels, `seen=3` for witnesses who point, `job=piano&play=900` played by the computer, `from=x,y,z&to=x,y,z` beside me.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { Bot } from "./core/bot";
import { Mood } from "./core/folk";
import { Run } from "./core/job";
import type { CitySim } from "./core/sim";
import { jobOf } from "./core/story";
import { COATS, coat, type KindId, kindOf, paint, type PaintId } from "./core/tuning";
import { noInput, World } from "./core/world";
import { createScene } from "./look/scene";
import { createEye } from "./play/eye";

export async function createStill(engine: Engine, sim: CitySim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const world = (sim.world = new World(n("seed", 1)));
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  world.thumb = params.has("thumb");
  world.hour = n("hour", 15);
  world.pace = 0;
  world.rain = world.rainTo = n("rain", 0);
  world.wet = n("wet", world.rain > 0 ? 1 : 0);
  world.holdRain = true;
  for (let i = 0; i < n("murals", 0); i++) world.restored.add(i);
  const { me, city } = world;
  const job = jobOf(params.get("job") ?? "");
  const input = noInput();
  if (job) {
    const run = new Run(job, world);
    run.begin(world);
    const bot = new Bot();
    for (let i = 0; i < n("play", 600); i++) world.step(bot.step(world));
    if (params.has("hour")) world.hour = n("hour", 12);
  } else {
    const at = params.get("at");
    const home = city.place("studio");
    const [x = 0, z = 0] = at ? at.split(",").map(Number) : [home.doorX, home.doorZ];
    world.put(x, z, (n("yaw", 0) * Math.PI) / 180);
    const kind = params.get("car");
    if (kind) {
      for (const v of world.vehicles) if (Math.hypot(v.x - x, v.z - z) < 7) v.gone = true;
      const hue = paint((params.get("paint") ?? "red") as PaintId);
      const v = world.addVehicle(kindOf(kind as KindId), hue, x, z, me.yaw);
      v.mine = true;
      world.sit(v);
      v.load = params.get("load") ?? "";
      v.siren = params.has("siren");
    }
    for (let i = 0; i < n("ticks", 240); i++) world.step(input);
  }
  // Everybody near has just seen it, and points.
  if (params.has("seen")) {
    for (let i = 0; i < n("seen", 2); i++) world.deed("job");
    for (let i = 0; i < 30; i++) world.step(input);
    for (const f of world.folk) {
      if (Math.hypot(f.x - me.x, f.z - me.z) > 24 || !city.clear(f.x, f.z, me.x, me.z)) continue;
      [f.telling, f.left, f.mood, f.yaw] = [99, 99, Mood.look, Math.atan2(me.z - f.z, me.x - f.x)];
    }
  }
  if (params.has("coat")) me.coat = coat(params.get("coat") as (typeof COATS)[number]["id"]);
  if (params.has("heat")) world.heat = n("heat", 60);
  const eye = createEye(engine, sim);
  scene.plain = !params.has("marks");
  scene.goal = world.run?.goal ?? null;
  const canvas = document.getElementById("view")!;
  const aspect = (): number => canvas.clientWidth / canvas.clientHeight;
  for (let i = 0; i < 60; i++) eye.update(0.1, 0, aspect());
  world.events.length = 0;
  const xyz = (key: string): number[] => (params.get(key) ?? "0,0,0").split(",").map(Number);
  return {
    controls() {},
    update({ dt, time }) {
      const { camera } = engine;
      if (params.get("shot") === "play") eye.update(dt, time, aspect());
      if (params.has("high")) {
        const h = n("high", 50);
        camera.position.set([eye.x, h + city.land(eye.x, eye.z), eye.z + h * n("lean", 0.3)]);
      }
      if (params.has("from")) {
        const [f, t] = [xyz("from"), xyz("to")];
        camera.position.set([me.x + f[0]!, me.y + f[1]!, me.z + f[2]!]);
        camera.target.set([me.x + t[0]!, me.y + t[1]!, me.z + t[2]!]);
      }
      scene.update(dt, time + n("time", 3), camera.target[0]!, camera.target[2]!);
    },
  };
}
