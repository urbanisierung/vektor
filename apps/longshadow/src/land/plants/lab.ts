/**
 * Single plants on plain ground, for `node lab.mjs`: `?plant=0&shape=1&view=near,row,x:y:z:x:y:z`. `plant` is a kind as
 * in the sim. From left to right stand its three levels of detail and its picture, `gap` metres apart. `sun` is compass and
 * height in degrees; `texels` a side of the surfaces, `tier` as in the game.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { AIRS } from "../../sky";
import { loadSurfaces, SURFACES } from "../../surfaces";
import { plantMatrix, treeMaterials } from "./index";
import { PLANTS } from "./surfaces";
import { growTree, type TreeKind } from "@vektor/nature";

const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
await loadSurfaces(engine, n("texels", 256), [PLANTS]);

const [compass, up] = (params.get("sun") ?? "235,38")
  .split(",")
  .map((d) => (Number(d) * Math.PI) / 180);
const { environment, camera } = engine;
const air = AIRS[n("hour", 3)]!;
environment.sun.direction = [
  Math.sin(compass!) * Math.cos(up!),
  Math.sin(up!),
  -Math.cos(compass!) * Math.cos(up!),
];
environment.sun.color = [...air.color];
environment.sky = air.sky;
environment.exposure = air.exposure;
environment.clouds = air.clouds;
environment.fogColor.fill(0);
environment.fogDensity = air.haze;
environment.wetness = environment.rain = 0;
camera.fov = (n("fov", 60) * Math.PI) / 180;

const floor = new Mesher();
floor.box([0, -0.5, 0], [400, 0.5, 400]);
const still = engine.createTransforms(1);
still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.11, 0.12, 0.045], roughness: 0.95 }),
  transforms: still,
  instances: new Uint32Array([0]),
});

const kind = n("plant", 0) as TreeKind;
const gap = n("gap", 14);
const start = performance.now();
const tree = growTree(kind, n("shape", 0));
console.log(`grown in ${(performance.now() - start).toFixed(0)} ms, layer ${SURFACES["twigs"]}`);
const transforms = engine.createTransforms(4);
const matrices = new Float32Array(64);
for (let i = 0; i < 4; i++)
  plantMatrix(matrices, i, (i - 1.5) * gap, 0, 0, n("yaw", 0), n("size", 1));
transforms.write(matrices);
const { bark, leaves } = treeMaterials(engine, kind);
tree.levels.forEach((level, l) => {
  const parts = [
    ...(level.wood ? [{ mesh: engine.addMesh(level.wood), material: bark }] : []),
    ...(level.leaves ? [{ mesh: engine.addMesh(level.leaves), material: leaves }] : []),
  ];
  const sum = [level.wood, level.leaves].map((m) => (m ? m.indices.length / 3 : 0));
  console.log(`level ${l}: ${sum.join(" + ")} triangles`);
  for (const part of parts)
    engine.addBatch({ ...part, transforms, instances: new Uint32Array([l]) });
  if (l === 0)
    engine.addImpostor({ parts, transforms, instances: new Uint32Array([3]), near: 0.01 });
});

const NAMED: Readonly<Record<string, readonly number[]>> = {
  // Ten metres from the first, as beside the path in Corrie Wood.
  near: [-1.5 * gap + 2.5, 1.7, 11, -1.5 * gap + 1, 6.6, 0],
  under: [-1.5 * gap + 1, 1.7, 3.2, -1.5 * gap, 7.5, -1],
  row: [0, 3, 2.6 * gap, 0, 7.5, 0],
};
const views = (params.get("view") ?? "near").split(",");
const state = globalThis as unknown as { drawn: number; next(): void };
state.drawn = -1;
const draw = async (i: number): Promise<void> => {
  const pose = NAMED[views[i]!] ?? views[i]!.split(":").map(Number);
  camera.position.set(pose.slice(0, 3));
  camera.target.set(pose.slice(3, 6));
  for (let f = 0; f < n("settle", 6); f++) {
    engine.render(1 / 60);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
  state.drawn = i;
};
state.next = () => {
  if (state.drawn + 1 < views.length) void draw(state.drawn + 1);
};
void draw(0);
