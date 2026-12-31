/**
 * Pictures without a player: `level=fullmoon&at=900` is that level after 15 seconds, played as `core/plan.ts` says. `zoom=3&x=12&y=5`: nearer,
 * around that place in metres; `moon=0.4`: the moon stands right behind it, 40 cm above; `on=3&up=0.3`: around that sleeper, 30 cm higher; `yaw=0.4&pitch=0.2` from the side; `home`: the camera of the menu;
 * `day=2027-01-04`: the level of that day; `ears`: how far one hears; `pick=2&dream=4`: one is chosen. Several in one load, each with
 * what differs: `shot=play@level:drift;at:900,play@level:pillows;zoom:3`.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { daily } from "./core/daily";
import { LEVELS } from "./core/levels";
import { Guide } from "./core/plan";
import type { NightSim } from "./core/sim";
import { createEye } from "./play/eye";
import { createScene } from "./scene";

const query = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
let params = query;
let first = true;
/** The player in the picture. */
let guide = new Guide([]);

function arrange(sim: NightSim): void {
  const day = params.get("day");
  const number = Math.max(
    0,
    LEVELS.findIndex((l) => l.id === (params.get("level") ?? "drift")),
  );
  const level = day ? daily(day) : LEVELS[number]!;
  sim.begin(level, day ? -1 : number);
  guide = new Guide(level.plan);
  for (let i = Number(params.get("at") ?? 600); i > 0 && !sim.night.world.over; i--) {
    think(sim);
    sim.night.step();
  }
  sim.night.world.eventCount = 0;
  first = true;
}
function think({ night }: NightSim): void {
  for (let deed; (deed = guide.think(night.world));)
    if (deed.dream) night.give(deed.who, deed.dream);
    else night.take(deed.who);
}
/** What the name of a view says after the @. */
export function mark(sim: NightSim, says: string): void {
  params = new URLSearchParams(query);
  for (const part of says.split(";")) {
    const [key = "", value = ""] = part.split(":");
    params.set(key, value);
  }
  arrange(sim);
}

export async function createStill(engine: Engine, sim: NightSim): Promise<GameParts> {
  arrange(sim);
  const scene = await createScene(engine, sim, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, sim);
  sim.before = () => think(sim);
  sim.view(1);
  const canvas = document.getElementById("view")!;
  const place = { x: 0, y: 0 };
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  return {
    controls() {},
    update({ dt, time }) {
      scene.ears = params.has("ears");
      scene.chosen = n("pick", -1);
      scene.dream = n("dream", 0);
      scene.ready = scene.dream > 0;
      eye.home = params.has("home");
      for (let i = 0; i < sim.happened; i++) scene.show(sim.events[i]!);
      sim.happened = 0;
      scene.update(first ? 1 : dt, time);
      eye.zoom = n("zoom", 1);
      eye.x = n("x", 16);
      eye.y = n("y", 9);
      if (params.has("on") && scene.where(n("on", 0), place)) {
        eye.x = place.x;
        eye.y = place.y + n("up", 0);
      }
      eye.update(first ? 100 : dt, time, canvas.clientWidth / canvas.clientHeight);
      first = false;
      const { camera, lens } = engine;
      if (params.has("yaw") || params.has("pitch")) {
        const [yaw, pitch, far] = [n("yaw", 0), n("pitch", 0.07), lens.focus];
        camera.position[0] = camera.target[0]! + Math.sin(yaw) * Math.cos(pitch) * far;
        camera.position[1] = camera.target[1]! + Math.sin(pitch) * far;
        camera.position[2] = Math.cos(yaw) * Math.cos(pitch) * far;
      }
      if (params.has("moon")) {
        // A long lens, and the moon stands right behind that place, so much above the middle.
        const fov = 0.15;
        const far = (lens.focus * Math.tan(camera.fov / 2)) / Math.tan(fov / 2);
        const [hx, hy] = [camera.target[0]!, camera.target[1]! + n("moon", 0)];
        const [dx, dy, dz] = [25 - hx, 25 - hy, -80];
        const long = Math.hypot(dx, dy, dz);
        camera.position[0] = hx - (dx / long) * far;
        camera.position[1] = hy - (dy / long) * far;
        camera.position[2] = (-dz / long) * far;
        camera.fov = fov;
        lens.focus = far;
        lens.aperture = 0;
      }
      if (params.has("open")) lens.aperture = n("open", 0);
    },
  };
}
