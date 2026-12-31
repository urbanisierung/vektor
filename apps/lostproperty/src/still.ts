/**
 * Pictures without a player: `scene=office&facts=boiler,second` and `who=me:x,z,yaw`, or several of them, one a mark: `v1=scene:office;facts:boiler`
 * with `shot=play@1,play@2`. `say=halt` lets somebody speak, `eye=x,y,z&at=x,y,z` puts the camera elsewhere.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { fresh, Game } from "./core/rules";
import { type SceneId, STORY } from "./core/story";
import { World } from "./scene";

type Params = (key: string) => string | null;
const ask = (): string => document.documentElement.dataset["mark"] ?? "";
export async function createStill(engine: Engine): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const world = new World(engine, new Game(STORY, fresh()), Number(params.get("texels") ?? 0) || undefined); // prettier-ignore
  await world.kit.ready;
  let mark = "";
  let get: Params = (k) => params.get(k);
  const load = async (): Promise<void> => {
    const own = new Map((params.get(`v${mark}`) ?? "").split(";").filter(Boolean).map((p) => p.split(":") as [string, string])); // prettier-ignore
    get = (k) => own.get(k) ?? params.get(k);
    const { state } = world.game;
    state.facts = new Set((get("facts") ?? "").split(",").filter(Boolean));
    const scene = (get("scene") ?? "office") as SceneId;
    state.at = scene;
    await world.enter(scene);
    const row = get("row");
    if (row) world.line(row.split(","));
    const me = (get("me") ?? "").split(",").map(Number);
    if (me.length === 3) {
      [world.me.pose.x, world.me.pose.z] = [me[0]!, me[1]!];
      world.me.pose.yaw = world.me.want = me[2]!;
    }
    world.speaking = get("say") ?? "";
    world.partner = get("with") ?? "";
    world.close = Number(get("close") ?? 0);
    world.snap();
  };
  mark = ask();
  await load();
  /** Lets the lamps burn and everybody turn round before the picture. */
  const warm = (): void => {
    for (let i = 0; i < Number(get("warm") ?? 70); i++) world.update(1 / 30);
  };
  warm();
  /** Another camera, if one was asked for. */
  const frame = (): void => {
    const [eye, at] = [get("eye")?.split(",").map(Number), get("at")?.split(",").map(Number)];
    if (eye?.length === 3 && at?.length === 3) {
      engine.camera.position.set(eye);
      engine.camera.target.set(at);
      engine.lens.focus = Math.hypot(eye[0]! - at[0]!, eye[1]! - at[1]!, eye[2]! - at[2]!);
    }
  };
  return {
    controls() {},
    async settle() {
      if (ask() === mark) return;
      mark = ask();
      await load();
      warm();
      // Haze remembers the light of the scene before: it forgets it far up in the air.
      engine.camera.position[1]! += 3000;
      engine.camera.target[1]! += 3000;
      engine.render(0);
      await engine.context.device.queue.onSubmittedWorkDone();
      world.update(1 / 60);
      frame();
    },
    update({ dt }) {
      world.update(dt);
      frame();
    },
  };
}
