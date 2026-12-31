/**
 * Pictures without a player: `day=12` is that day of a farm that the bot has worked, `seed`, `manner=careless`; `place=lake` puts her there,
 * `hour=18.5`, `miles=5`, `weather=rain`, `mood=graze`; the camera by `zoom=0..1`, `turn` (radians), `tip`, `on=x_z` on the shell, or `from=x_y_z`
 * and `to=x_y_z` in her own metres. Several in one load: `shot=play@1,play@2&v1=place:lake;hour:20&v2=zoom:0.1`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { Bot } from "./core/bot";
import { PLACES, type Place, type Weather } from "./core/goods";
import type { FarmSim } from "./core/sim";
import { LEGS } from "./core/tuning";
import type { Mood } from "./look/tortoise";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: FarmSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  let own = new Map<string, string>();
  const get = (key: string): string | null => own.get(key) ?? params.get(key);
  const n = (key: string, other: number): number => Number(get(key) ?? other);
  const list = (key: string): number[] | null => get(key)?.split("_").map(Number) ?? null;
  const mark = (): string => document.documentElement.dataset["mark"] ?? (params.get("shot") ?? "").split(",")[0]!.split("@")[1] ?? ""; // prettier-ignore
  const read = (): void => {
    const text = params.get(`v${mark()}`) ?? "";
    own = new Map(text.split(";").filter(Boolean).map((p) => p.split(":") as [string, string])); // prettier-ignore
  };
  let shown = mark();
  read();
  sim.begin(n("seed", 3));
  const { world } = sim;
  const bot = new Bot(world, get("manner") === "careless" ? "careless" : "careful");
  while (world.s.day < n("day", 1)) {
    bot.step();
    world.step();
  }
  world.wake();
  world.still = true;
  const pose = (): void => {
    const { s } = world;
    const place = get("place") as Place | null;
    if (place && PLACES.includes(place))
      s.roads[s.roads.length - 1] = { ...s.roads.at(-1)!, place };
    s.hour = n("hour", 9);
    if (params.has("miles") || own.has("miles")) s.miles = n("miles", 0);
    s.weather = (get("weather") ?? "clear") as Weather;
    if (!get("market")) s.market = null;
    if (get("finds")) s.finds = [];
    // The end of the road, `hob=1`.
    if (get("hob"))
      while (s.roads.length < LEGS) s.roads.unshift({ ...s.roads[0]!, place: "marsh" });
    world.events.length = 0;
    world.settle();
    const on = list("on");
    if (on) Object.assign(world.me, { x: on[0], z: on[1], px: on[0], pz: on[1] });
    const look = n("look", Number.NaN);
    if (Number.isFinite(look)) Object.assign(world.me, { dx: Math.sin(look), dz: Math.cos(look) });
  };
  pose();
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  const eye = createEye(engine, scene.tortoise, () => scene.land);
  let cut = true;
  let clock = 20;
  const update = (dt: number): void => {
    if (mark() !== shown) {
      shown = mark();
      read();
      pose();
      scene.cut();
      cut = true;
    }
    clock += dt;
    scene.mood = get("mood") as Mood | null;
    Object.assign(eye, { zoom: n("zoom", 0.36), turn: n("turn", 0), tip: n("tip", 0) });
    if (world.walking) world.s.miles += dt * 0.012;
    scene.update(dt, clock);
    const { x, z } = world.me;
    eye.update(dt, clock, { x, y: scene.farm.high(x, z), z }, cut);
    cut = false;
    eye.hob = get("hob") ? scene.hob.eye : null;
    scene.hob.awake = 1;
    const [from, to] = [list("from"), list("to")];
    engine.camera.fov = n("fov", 0.9);
    if (!from || !to) return;
    const m = scene.kit.shell;
    const put = (p: number[], out: Float32Array): void => {
      for (let r = 0; r < 3; r++) out[r] = m[r]! * p[0]! + m[4 + r]! * p[1]! + m[8 + r]! * p[2]! + m[12 + r]!; // prettier-ignore
    };
    put(from, engine.camera.position);
    put(to, engine.camera.target);
    engine.lens.focus = Math.hypot(from[0]! - to[0]!, from[1]! - to[1]!, from[2]! - to[2]!);
  };
  sim.view(1);
  return {
    controls() {},
    update: ({ dt }) => update(dt),
    async settle() {
      await scene.travel();
      scene.cut();
      cut = true;
      update(0);
    },
  };
}
