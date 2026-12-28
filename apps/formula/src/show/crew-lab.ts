/**
 * A car at its box with its crew, for `PAGE=crew.html node lab.mjs out.png "view=front&t=0.7&settle=4"`.
 * `t`: seconds that the car has stood; below 0 it is that many seconds times 20 m before its box. `left`: seconds since it
 * drove off. `view`: names below or `x:y:z:x:y:z[:degrees]` from the box, y from the ground, the car looking along -z.
 * `broken`: the nose is damaged. `lean`: a phone's crew. `team`, `compound`, `tier`, `settle`.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Car, CARS, LAYOUT, Pit, type Road, Status, Word } from "@vektor/formula-wasm";
import { Mesher } from "@vektor/shell";
import { createCars } from "../cars/index";
import { GROUND } from "../cars/skin";
import type { Stage } from "../part";
import { loadSurfaces, SURFACES } from "../surfaces";
import { createCrew } from "./crew";

const VIEWS: Record<string, readonly number[]> = {
  front: [-4.2, 2.2, -6, 0, 0.4, -0.6, 40],
  side: [-7.5, 1.6, -0.2, 0, 0.55, -0.2, 40],
  right: [6.5, 2.6, 2.2, 0, 0.4, -0.4, 42],
  rear: [3.6, 2.1, 6.2, 0, 0.4, 0.6, 40],
  top: [-0.01, 10, 0, 0, 0, -0.2, 40],
  wheel: [-3.4, 1.35, -3.9, -1.25, 0.45, -1.8, 36],
  gun: [-2.6, 1.0, 0.0, -1.2, 0.45, -1.7, 40],
  nose: [-3.2, 1.5, -5, 0, 0.3, -2.8, 40],
};
const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const begun = performance.now();
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "medium", renderScale: 1 },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
const { environment, camera } = engine;
environment.sun.direction = [-0.5, 0.62, -0.35];
environment.sun.color = [3.9, 3.1, 2.2];
environment.sky = 3;
environment.clouds = 0.35;
environment.fogDensity = 0.00006;
environment.rain = 0;
environment.wetness = 0;
await loadSurfaces(engine, n("texels", 256));

const floor = new Mesher();
floor.box([0, -0.1, -100], [60, 0.1, 60]);
const still = engine.createTransforms(1);
still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: SURFACES["asphalt"]!,
    tiling: 0.5,
    porosity: 0.8,
  }),
  transforms: still,
  instances: new Uint32Array([0]),
});

const floats = new Float32Array(LAYOUT.floats);
const words = new Int32Array(LAYOUT.words);
words[Word.count] = CARS;
words[Word.phase] = 1;
const t = n("t", 1);
const gone = n("left", -1);
const state = gone >= 0 ? Pit.out : t < 0 ? Pit.in : Pit.standing;
for (let car = 1; car < CARS; car++) words[Word.status + car] = 1 << Status.gone;
words[Word.status] = n("compound", 0) | (state << Status.pit);
words[Word.cars] = (3 << 5) | (6 << 12);
floats[1] = -GROUND;
floats[2] = -100 + (t < 0 ? -t * 20 : 0) - Math.max(0, gone) * 8;
floats[Car.rot + 3] = 1;
floats[Car.aero] = params.has("broken") ? 0.3 : 1;
floats[Car.stood] = gone >= 0 ? Math.max(t, 2.4) : Math.max(0, t);
floats[Car.s] = 100;

// A straight road: right of it +x, along it -z.
const answer = new Float32Array(4096 * 8);
const road = {
  length: 4000,
  facts: { pit: { first: 100, step: 20, boxD: 0 } },
  nodes: Array.from({ length: 1000 }, () => ({ left: { width: 6 }, right: { width: 6 } })),
  at(places: ArrayLike<number>) {
    for (let i = 0; i < places.length / 2; i++)
      answer.set([places[i * 2 + 1]!, 0, -places[i * 2]!], i * 8);
    return answer;
  },
} as unknown as Road;

const stage = {
  engine,
  sim: { floats, words },
  road,
  still: true,
  params: new URLSearchParams(),
  view: {
    camera: "tv",
    car: 0,
    team: n("team", 4),
    number: 0,
    helmet: -1,
    back: false,
    calm: false,
    ghost: null,
    line: false,
  },
} as unknown as Stage;
const cars = await createCars(stage);
const crew = createCrew(stage, params.has("lean"));
await crew.settle?.();

const views = (params.get("view") ?? "front").split(",");
const wait = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
const page = globalThis as unknown as { drawn: number; next(): void };
for (const [i, view] of views.entries()) {
  const [x, y, z, a, b, c, fov = 45] = (VIEWS[view] ?? view.split(":").map(Number)) as number[];
  camera.position.set([x!, y!, z! - 100]);
  camera.target.set([a!, b!, c! - 100]);
  camera.fov = (fov * Math.PI) / 180;
  engine.lens.cut = true;
  for (let k = 0; k < n("settle", 6); k++) {
    // Since it left: all of it at once, then still.
    cars.update(1 / 60, 0.1, 0);
    crew.update(k === 0 ? Math.max(0, gone) : 0, 0.1, 0);
    engine.render(1 / 60);
    await wait();
  }
  await engine.context.device.queue.onSubmittedWorkDone();
  console.log(
    view,
    engine.stats.triangles,
    "triangles",
    `${((performance.now() - begun) / 1000).toFixed(0)} s`,
  );
  const next = new Promise<void>((done) => (page.next = done));
  page.drawn = i;
  await next;
}
