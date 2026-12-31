/**
 * Pictures without a player: `shot=play&hall=ball&min=5&px=20&py=3`, `ticks` runs the rules, `keys=1:30,17:3` holds keys (bits of core/solve),
 * More in one load: `shot=play@ball:5:20:3,play@organ:40:12:9` (hall, minute, place). `dir=-1`, `warm=0.5`, `ember=0.2`, `guests=3`, `home` the camera of the menu, `cam=x,y,distance`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { hallOf, type PlanId, PLANS } from "./core/halls";
import { towerOf } from "./core/climb";
import type { ThawSim } from "./core/sim";
import { type Keys, press } from "./core/solve";
import { setOut, type State, World } from "./core/world";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

let says = "";
/** What a view asks for after its @. */
export const mark = (_: unknown, text: string): void => {
  says = text;
};
export async function createStill(engine: Engine, sim: ThawSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const id = (params.get("hall") ?? "gate") as PlanId;
  const begin = (hall: string, min: number, x?: number, y?: number): World => {
    const w = new World(hall === "tower" ? towerOf(params.get("day") ?? "2026-12-24").hall : hallOf(hall in PLANS ? (hall as PlanId) : "gate"), setOut({ time: min * 60, runs: false, ember: n("ember", 1), guests: n("guests", 0) })); // prettier-ignore
    const { hero } = w;
    hero.x = x ?? hero.x;
    hero.y = y ?? hero.y;
    hero.dir = n("dir", hero.dir);
    hero.top = hero.y;
    return w;
  };
  const first = (params.get("shot") ?? "").split(",")[0]!.split("@")[1]?.split(":");
  let world = first ? begin(first[0]!, Number(first[1]), Number(first[2]), Number(first[3])) : begin(id, n("min", 2), params.has("px") ? n("px", 0) : undefined, params.has("py") ? n("py", 0) : undefined); // prettier-ignore
  const { hero } = world;
  if (params.has("state")) hero.state = params.get("state") as State;
  const keys: Keys = (params.get("keys") ?? "").split(",").filter(Boolean).map((k) => k.split(":").map(Number) as [number, number]); // prettier-ignore
  const list = keys.flatMap(([bits, t]) => Array.from({ length: t }, () => bits));
  let step = 0;
  sim.before = (w) => press(w.input, list[step++] ?? list.at(-1) ?? 0);
  sim.enter(world);
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  const eye = createEye(engine, sim);
  eye.home = params.has("home");
  eye.close = n("close", 0);
  const canvas = document.getElementById("view")!;
  const cam = (params.get("cam") ?? "").split(",").map(Number);
  let time = 3;
  let shown = params.get("shot")?.split(",")[0]?.split("@")[1] ?? "";
  const update = ({ dt }: { dt: number }): void => {
    time += dt;
    for (let i = 0; i < world.eventCount; i++) scene.show(world.events[i]!);
    world.eventCount = 0;
    scene.update(dt, time);
    eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
    if (cam.length !== 3) return;
    engine.camera.target.set([cam[0]!, cam[1]!, 0]);
    engine.camera.position.set([cam[0]!, cam[1]! + cam[2]! * 0.08, cam[2]!]);
    engine.lens.focus = cam[2]!;
  };
  return {
    controls() {},
    update,
    async settle() {
      if (!says || says === shown) return;
      shown = says;
      const [hall, min, x, y] = says.split(":");
      world = begin(hall!, Number(min), Number(x), Number(y));
      sim.enter(world);
      await scene.enter();
      eye.cut();
      for (let i = 0; i < 12; i++) {
        world.step();
        sim.view(1);
        update({ dt: 1 / 60 });
      }
    },
  };
}
