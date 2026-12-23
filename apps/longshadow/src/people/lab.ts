/**
 * People alone on a plain floor, for `node lab.mjs`: `?view=face,body&settle=4&sun=210,25&tier=low`. `view` is a name
 * below or `x:y:z:x:y:z`, eye then target. `sun` is compass and height in degrees; people look along -Z, to the north.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { createSurfaces, SURFACES } from "../surfaces";
import { mouldFigure, TAM } from "./figures";
import { BONES, createRig, solve, toMatrices } from "./skeleton";

const VIEWS: Record<string, readonly number[]> = {
  face: [0.22, 1.64, -0.72, 0, 1.58, 0],
  front: [0, 1.6, -0.75, 0, 1.58, 0],
  side: [0.75, 1.6, -0.05, 0, 1.58, 0],
  body: [0.9, 1.35, -2.6, 0, 0.9, 0],
  back: [-1.1, 1.5, 2.6, 0, 0.9, 0],
  play: [0.5, 2.1, 4.6, 0, 1.45, 0],
};

const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
createSurfaces(engine);

const [compass, up] = (params.get("sun") ?? "300,28").split(",").map((d) => (Number(d) * Math.PI) / 180);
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
floor.box([0, -0.1, 0], [12, 0.1, 12]);
const ground = engine.createTransforms(1);
ground.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.2, 0.19, 0.12], roughness: 0.95 }),
  transforms: ground,
  instances: new Uint32Array([0]),
});

const start = performance.now();
const { rest, parts } = mouldFigure(TAM, n("fine", 1));
const triangles = parts.reduce((sum, p) => sum + p.mesh.indices.length / 3, 0);
console.log(`moulded in ${(performance.now() - start).toFixed(0)} ms, ${triangles} triangles`);
const rig = createRig(rest);
let like;
for (const { layer, color, metallic, ...skin } of parts) {
  const material = engine.addMaterial({
    baseColor: color,
    roughness: 1,
    metallic,
    layer: SURFACES[layer]!,
  });
  like = engine.addCharacter(engine.addSkin({ ...skin, bones: BONES }), material, like);
}
solve(rig);
toMatrices(rig, like!.matrices);

const views = (params.get("view") ?? "body").split(",");
const state = globalThis as unknown as { drawn: number; next(): void };
state.drawn = -1;
const draw = async (i: number): Promise<void> => {
  const pose = VIEWS[views[i]!] ?? views[i]!.split(":").map(Number);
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
