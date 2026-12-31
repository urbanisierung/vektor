/**
 * Pictures without a player: `level=kitchen-3&at=30` is that night after 30 seconds, played by the computer. `view=home|above|near`,
 * `won` plays to the end, `sharp`, `mode=<kind>:<mode>[:x:y]` puts the first animal of a kind into a mode, `from=x,y,z` looks from beside the
 * mower, with `on=0` from beside the first animal. Several in one load: docs/plan/classics/shortcut.md.
 */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { Mode } from "./core/beast";
import { Bot } from "./core/bot";
import { levelOf, LEVELS, nightOf } from "./core/levels";
import type { NightSim } from "./core/sim";
import { createEye, type View } from "./play/eye";
import { createScene, YAW } from "./scene";

export async function createStill(engine: Engine, sim: NightSim): Promise<GameParts> {
  const first = new URLSearchParams(location.search);
  const others = (first.get("more") ?? "").split(";").filter(Boolean).map((q) => new URLSearchParams(q.replaceAll("/", "&").replaceAll("~", "="))); // prettier-ignore
  let params = first;
  const n = (key: string, other: number): number => Number(params.get(key) ?? other);
  const scene = await createScene(engine, sim, n("texels", 0) || undefined);
  const eye = createEye(engine, sim, scene);
  const canvas = document.getElementById("view")!;
  const at = { x: 0, y: 0, z: 0, yaw: 0 };
  let bot: Bot | null = null;
  const stage = async (): Promise<void> => {
    const level = levelOf(params.get("level") ?? "parterre-3") ?? LEVELS[2]!;
    sim.begin(nightOf(level, { seed: n("seed", 7), mowers: params.has("two") ? 2 : 1 }));
    const { world } = sim;
    bot = new Bot(world);
    const until = params.has("won") ? 60 * 400 : n("at", 20) * 60;
    for (let i = 0; i < until && world.phase !== "won" && world.phase !== "lost"; i++) {
      bot.think();
      world.step();
      world.eventCount = 0;
    }
    for (const k of params.get("mode")?.split(",") ?? []) {
      const [kind, mode, x, y] = k.split(":");
      const b = world.beasts.find((o) => o.kind === kind);
      if (!b) continue;
      if (x && y) b.stand(Number(y) * world.maze.w + Number(x));
      b.mode = Mode[mode as keyof typeof Mode] ?? 0;
      b.wait = 60;
      b.ball = 0;
    }
    if (params.has("sharp")) world.mowers[0]!.sharp = 480;
    await scene.build(level.garden);
    scene.marks = !params.has("plain");
    scene.settle();
    eye.view = (params.get("view") ?? "play") as View;
    sim.view(1);
    sim.before = params.has("move") ? () => bot?.think() : null;
    if (!params.has("move")) {
      if (world.phase === "ride" || world.phase === "caught") world.phase = "ready";
      for (const m of world.mowers) Object.assign(m.input, { x: 0, y: 0, button: false });
    }
    if (params.has("glow")) {
      world.glow = 100;
      scene.show({ what: "rocket", x: 0, y: 0, n: n("glow", 2), who: 0 });
    }
  };
  const update = (dt: number, time: number): void => {
    const { world } = sim;
    for (let i = 0; i < world.eventCount; i++) scene.show(world.events[i]!);
    world.eventCount = 0;
    scene.update(dt, time);
    eye.jump();
    eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
    const from = params.get("from")?.split(",").map(Number);
    if (from?.length !== 3) return;
    // `ahead`: seen from the way the mower looks, the third number is ahead of it.
    if (params.has("ahead")) {
      const [x, , z] = from as [number, number, number];
      const yaw = YAW[world.mowers[0]!.face]!;
      from[0] = x * Math.cos(yaw) + z * Math.sin(yaw);
      from[2] = z * Math.cos(yaw) - x * Math.sin(yaw);
    }
    const high = n("high", 0.6);
    const b = params.has("on") ? world.beasts[n("on", 0)] : undefined;
    const { lie } = scene.garden!;
    if (b) Object.assign(at, { x: lie.x(b.x), y: lie.y(b.x, b.y), z: lie.z(b.y) });
    else scene.where(0, at);
    engine.camera.target.set([at.x, at.y + high, at.z]);
    engine.camera.position.set([at.x + from[0]!, at.y + high + from[1]!, at.z + from[2]!]);
    engine.lens.focus = Math.hypot(...from);
    engine.lens.aperture = 0.03;
  };
  await stage();
  let begun = false;
  return {
    controls() {},
    async settle() {
      if (!begun) {
        begun = true;
        return;
      }
      params = others.shift() ?? params;
      await stage();
      for (let i = 0; i < 40; i++) update(1 / 30, 3 + i / 30);
    },
    update: ({ dt, time }) => update(dt, time),
  };
}
