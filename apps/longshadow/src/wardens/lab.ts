/**
 * Wardens alone on a plain floor, for `node lab.mjs out.png "foe=1&act=16&since=20&view=front,side" 960x540`.
 * `foe`, `extra`, `act`, `since` (ticks) as for stills of the game. `v` metres a second, `t` seconds it has walked, `held`,
 * `coarse`, `alarm`, `strip` in a row each `gap` ticks further on, `apart` metres. `view` a name below or `x:y:z:x:y:z`, eye then
 * target. `sun` compass and height in degrees; wardens look along -z, to the north. `size` scales the views, for the large ones.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { createSurfaces } from "../surfaces";
import { bring } from "./act";
import { createModel } from "./index";
import { machineOf, MACHINES } from "./machines";
import { MACHINES as WARDENS } from "./surfaces";

const VIEWS: Record<string, readonly number[]> = {
  front: [1.5, 1.7, -4.2, 0, 1.15, 0],
  side: [4.6, 1.5, -0.4, 0, 1.15, 0],
  back: [-1.9, 1.9, 3.9, 0, 1.15, 0],
  near: [0.8, 1.8, -1.9, 0, 1.5, 0],
  works: [-0.7, 1.8, 1.6, 0, 1.45, 0],
  row: [0, 2.2, -9, 0, 1, 0],
  above: [1.5, 6, -5, 0, 0.6, 0],
};
const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
createSurfaces(engine, 512, [WARDENS]);
const [compass, up] = (params.get("sun") ?? "40,34")
  .split(",")
  .map((d) => (Number(d) * Math.PI) / 180);
const { environment, camera } = engine;
environment.sun.direction = [
  Math.sin(compass!) * Math.cos(up!),
  Math.sin(up!),
  -Math.cos(compass!) * Math.cos(up!),
];
environment.sun.color = [3, 2.5, 1.9];
environment.sky = 3.2;
environment.exposure = 0.9;
environment.fogDensity = 0.002;
environment.wetness = environment.rain = 0;
camera.fov = 0.7;

const floor = new Mesher();
floor.box([0, -0.1, 0], [30, 0.1, 30]);
const ground = engine.createTransforms(1);
ground.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.2, 0.19, 0.12], roughness: 0.95 }),
  transforms: ground,
  instances: new Uint32Array([0]),
});

const clock = performance.now();
const entry = MACHINES[machineOf(n("foe", 1), n("extra", 0))]!;
const strip = n("strip", 1);
const coarse = params.has("coarse");
const held = params.has("held");
const model = createModel(engine, { ...entry, near: coarse ? 0 : strip, far: coarse ? strip : 0 });
console.log(
  `${entry.name}: ${(performance.now() - clock).toFixed(0)} ms, ${model.plan.kit.triangles} triangles`,
);
for (let i = 0; i < strip; i++) {
  const puppet = bring(
    model.plan,
    {
      foe: n("foe", 1),
      extra: n("extra", 0),
      act: n("act", 0),
      since: (n("since", 0) + i * n("gap", 10)) / 60,
      lead: n("t", 2),
      v: n("v", 0),
      x: (i - (strip - 1) / 2) * n("apart", 2.6),
      yaw: n("yaw", 0),
      alarm: n("alarm", 0),
      aim: [n("ax", 0), n("ay", 0), n("az", -3)],
    },
    i,
  );
  const copy = (coarse ? model.far : model.near)[i]!;
  puppet.write(copy.plain[0]!.matrices);
  for (const c of held ? copy.held : copy.plain) c.visible = true;
}

const views = (params.get("view") ?? "front").split(",");
const state = globalThis as unknown as { drawn: number; next(): void };
state.drawn = -1;
const draw = async (i: number): Promise<void> => {
  const size = n("size", 1);
  const pose = (VIEWS[views[i]!] ?? views[i]!.split(":").map(Number)).map((v) => v * size);
  camera.position.set(pose.slice(0, 3));
  camera.target.set(pose.slice(3));
  for (let f = 0; f < n("settle", 4); f++) {
    engine.render(1 / 60);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
  state.drawn = i;
};
state.next = () => {
  if (state.drawn + 1 < views.length) void draw(state.drawn + 1);
};
void draw(0);
