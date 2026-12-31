/**
 * Pictures without a player. Of one world, `seed`, `mode`, `bot=20000` (the program has played so many steps), and of it any number of
 * places: `shot=p@near=tower;hour=0.7,p@near=ruin2;off=0:3:4;yaw=40`. What such a place can say: `day`, `hour` (0 dawn, 0.4 noon,
 * 0.75 night), `chapter`, `great`, `near` (spawn, tower, ruin0 to 5, or an island's name in small letters without gaps), `off` from
 * there in metres, up over the ground (`y` instead: from the middle of the tide), `yaw`, `pitch`, `fov` in degrees, `build` (builds.ts), `hold`, `tool`, `hand`, `foes` (all three stand in front). Named ones: SPOTS.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { build } from "./builds";
import type { Item, Tool } from "./core/blocks";
import { Bot } from "./core/bot";
import { grow } from "./core/gen";
import { columnAt, SEA, xOf, yOf, zOf } from "./core/grid";
import { growNow, MODES } from "./core/keep";
import type { IslandSim } from "./core/sim";
import { DAY } from "./core/tide";
import { World } from "./core/world";
import { Eye } from "./play/eye";
import { createScene } from "./scene";

export const SPOTS: Record<string, string> = {
  spawn: "near=spawn;hour=0.2",
  tower: "near=tower;off=-13:4:15;yaw=-41;pitch=9;hour=0.6;chapter=8;day=4",
  over: "near=spawn;off=0:14:0;pitch=-25;hour=0.4",
  dusk: "near=tower;off=-14:10:17;yaw=-39;pitch=-3;hour=0.63;chapter=8",
  night: "near=tower;off=-15:9:18;yaw=-40;pitch=3;hour=0.78;chapter=8;day=6",
  ebb: "near=ruin2;off=7:2:8;yaw=41;pitch=-8;hour=0.36;day=4",
  polder: "build=polder;near=build;off=9:6:11;yaw=39;pitch=-22;hour=0.72;day=6;y=1",
  yard: "near=build;off=3:0:4;yaw=-30;pitch=2;hour=0.81;day=6",
  cellar: "build=cellar;near=build;off=0.5:0:0.8;yaw=60;pitch=3;hour=0.5;day=6;y=-3",
  foes: "near=spawn;off=0:0:0;yaw=200;pitch=-24;hour=0.3;foes=1",
  below: "near=ruin3;off=5:1.2:6;yaw=40;pitch=-6;hour=0.5;day=2",
  hand: "near=spawn;hour=0.1;hand=1;hold=dike;tool=spade;pitch=-30",
};
/** Set by the still, called for every place after the first, too. */
let go: (spec: string) => void = () => {};
export const mark = (_: unknown, spec: string): void => go(spec);

export async function createStill(engine: Engine, sim: IslandSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const world = new World(growNow(grow(Number(params.get("seed") ?? 1))), MODES.find((m) => m === params.get("mode")) ?? "story"); // prettier-ignore
  sim.world = world;
  const bot = Number(params.get("bot") ?? 0);
  if (bot > 0) {
    const habit = new Bot(world).story();
    for (let i = 0; i < bot && !habit.next().done; i++) world.step();
  }
  world.eventCount = 0;
  const scene = await createScene(engine, sim, Number(params.get("texels") ?? 0) || undefined);
  const eye = new Eye(engine, sim);
  const { input } = world;
  /** The middle of what was built last. */
  let built = world.land.spawn;
  let [x, y, z, yaw, pitch, hangs, first] = [world.x, world.y, world.z, input.yaw, -0.1, false, true]; // prettier-ignore
  let guests = false;
  const meet = (): void => {
    for (let k = 0; k < 3; k++) {
      const f = world.foes.all[k]!;
      if (!guests && f.alive) f.alive = false;
      if (!guests) continue;
      const a = yaw + (1 - k) * 0.42;
      const [fx, fz] = [x - Math.sin(a) * 2.6, z - Math.cos(a) * 2.6];
      Object.assign(f, { kind: k, x: fx, z: fz, y: yOf(world.topOf(columnAt(fx, fz))), yaw: a + 0.5, life: 9, fear: 0, age: 100, alive: true, vx: 0, vz: 0 }); // prettier-ignore
    }
  };
  const apply = (says: string): void => {
    const spec = new Map((SPOTS[says] ?? says).split(";").map((p) => p.split("=") as [string, string])); // prettier-ignore
    const n = (key: string, other: number): number => Number(spec.get(key) ?? other);
    if (spec.has("great")) world.great = n("great", 0);
    if (spec.has("day")) world.day = n("day", 1);
    world.tide = world.tideFor(world.day);
    if (spec.has("chapter")) world.restore(n("chapter", 0), n("chapter", 0) > 0);
    if (spec.has("build")) {
      // Built at low water.
      world.water.settle(SEA - 9);
      world.water.pool.fill(0);
      built = build(world, spec.get("build")!);
    }
    if (spec.has("hour")) world.hour = Math.round(n("hour", 0) * DAY);
    world.water.settle(world.seaLevel());
    const hold = spec.get("hold") as Item | undefined;
    world.holding = hold ?? null;
    if (hold) world.give(hold, 40);
    if (spec.has("tool")) world.tools.add(spec.get("tool") as Tool);
    const near = spec.get("near");
    if (near) {
      const { land } = world;
      const isle = land.isles.find((i) => i.name.toLowerCase().replaceAll(/\W/g, "") === near);
      const c = near === "build" ? built : near === "tower" ? land.tower : near.startsWith("ruin") ? land.ruins[Number(near.at(-1))]! : land.spawn; // prettier-ignore
      const [ox = 0, oy = 0, oz = 0] = (spec.get("off") ?? "0:0:0").split(":").map(Number);
      world.x = (isle?.x ?? xOf(c)) + ox;
      world.z = (isle?.z ?? zOf(c)) + oz;
      world.y = (spec.has("y") ? n("y", 0) : yOf(world.topOf(world.columnHere()))) + oy;
      hangs = oy !== 0 || spec.has("y");
    }
    if (spec.has("yaw")) yaw = (n("yaw", 0) * Math.PI) / 180;
    pitch = (n("pitch", -6) * Math.PI) / 180;
    eye.fov = n("fov", 68) / 57.3;
    scene.bare = !spec.has("hand");
    guests = spec.has("foes");
    [x, y, z, first] = [world.x, world.y, world.z, true];
    input.yaw = yaw;
    input.pitch = pitch;
    world.sense();
    sim.last.set([x, y, z]);
    scene.sea.update(0, false, true);
  };
  go = apply;
  apply([...params].map(([k, v]) => `${k}=${v}`).join(";"));
  sim.before = () => {
    input.x = input.y = 0;
    input.jump = input.dig = input.use = false;
    if (hangs) [world.x, world.y, world.z, world.vy] = [x, y, z, 0];
  };
  return {
    controls() {},
    update({ dt, time }) {
      for (let i = 0; i < world.eventCount; i++) scene.show(world.events[i]!);
      world.eventCount = 0;
      meet();
      if (first) eye.cut();
      eye.update(first ? 1 : dt, time, scene.sea, yaw, pitch);
      scene.update(first ? 20 : dt, time, eye.below);
      if (first) scene.finish();
      first = false;
    },
  };
}
