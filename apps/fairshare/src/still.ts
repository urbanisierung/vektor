/**
 * Pictures without a player: `room=first`, `steps=3` of its solution played, `rest=60` steps after that. `x`, `z`, `y`, `yaw`, `pitch` put one somewhere (measures,
 * degrees), `eye=x,y,z&to=x,y,z` in measures is a camera of its own without the hand. `me=2` one's own size. `hand=0`, `frame=0`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { Bot } from "./core/bot";
import { UNIT as U } from "./core/room";
import { ROOMS } from "./core/rooms";
import type { RoomSim } from "./core/sim";
import { FOV } from "./play/eye";
import { createScene } from "./scene";

export async function createStill(engine: Engine, sim: RoomSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const has = (key: string): boolean => params.has(key);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const list = (key: string): number[] => (params.get(key) ?? "").split(",").map(Number);
  sim.enter(ROOMS.find((r) => r.id === params.get("room")) ?? ROOMS[0]!);
  const { world } = sim;
  const plan = world.room.solve.slice(0, n("steps", 0));
  const bot = new Bot(world, plan);
  for (let i = 0; i < 30_000 && !bot.over; i++) {
    bot.think();
    sim.step();
    world.eventCount = 0;
  }
  if (bot.failed) console.warn(bot.failed);
  world.input.x = world.input.y = world.input.buttons = 0;
  for (let i = 0; i < n("rest", 60); i++) sim.step();
  const { me, input } = world;
  if (has("me")) me.s = n("me", 4);
  for (const k of ["x", "y", "z"] as const) if (has(k === "x" ? "px" : k === "y" ? "py" : "pz")) me[k] = n(`p${k}`, me[k]); // prettier-ignore
  if (has("yaw")) input.yaw = (n("yaw", 0) * Math.PI) / 180;
  if (has("pitch")) input.pitch = (n("pitch", 0) * Math.PI) / 180;
  sim.before = () => {
    input.x = input.y = input.buttons = 0;
  };
  sim.step();
  sim.view(1);
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  await scene.enter();
  scene.frames = n("frame", 1) !== 0;
  scene.hand = !has("eye") && n("hand", 1) !== 0;
  const { camera } = engine;
  return {
    controls() {},
    update({ dt, time }) {
      world.eventCount = 0;
      scene.update(dt, time);
      camera.fov = has("fov") ? (n("fov", 70) * Math.PI) / 180 : FOV;
      camera.near = 0.02;
      if (has("eye")) {
        camera.position.set(list("eye").map((v) => v * U));
        camera.target.set(list("to").map((v) => v * U));
        return;
      }
      const { x, y, z } = scene.eye;
      const c = Math.cos(me.pitch);
      camera.position.set([x, y, z]);
      camera.target.set([x - Math.sin(me.yaw) * c, y + Math.sin(me.pitch), z - Math.cos(me.yaw) * c]); // prettier-ignore
    },
  };
}
