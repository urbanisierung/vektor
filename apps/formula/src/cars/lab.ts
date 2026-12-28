/**
 * Cars alone on asphalt, for `node lab.mjs out.png "cars=0,3&view=front,rear"`. `cars`: which ones, `view`: names below or `x:y:z:x:y:z[:degrees]`,
 * eye then target from the first car's centre of mass. `steer` rad, `wings` 0..1, `spin` rad/s, `compound`, `discs` degrees, `aero` (front wing), `lamp`,
 * `wet`, `dirt`, `sun=bearing,height`, `inside`: from the driver's eyes, `gap` metres between cars.
 * `sheet=3`: that team's picture instead.
 */
import { createEngine, type Tier } from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  CARS,
  LAYOUT,
  Own,
  OWN_AT,
  type Road,
  Status,
  Word,
} from "@vektor/formula-wasm";
import { Mesher } from "@vektor/shell";
import type { Stage } from "../part";
import { loadSurfaces, SURFACES } from "../surfaces";
import { createCars } from "./index";
import { paintDirt, paintTeam } from "./livery";
import { GROUND } from "./skin";
import { TEAMS } from "./teams";

const VIEWS: Record<string, readonly number[]> = {
  front: [-2.6, 0.75, -4.6, 0, 0.02, -0.5, 46],
  rear: [2.7, 0.95, 4.7, 0, 0.05, 0.3, 46],
  side: [6.2, 0.35, -0.15, 0, 0.1, -0.15, 50],
  left: [-6.2, 0.35, -0.15, 0, 0.1, -0.15, 50],
  top: [0.01, 6, -0.1, 0, 0, -0.15, 50],
  nose: [-0.9, 0.55, -4.2, 0, -0.05, -2.2, 40],
  wheel: [-2.3, 0.2, -2.5, -0.75, 0.05, -1.75, 34],
  driver: [-1.1, 0.95, -1.6, 0, 0.35, -0.1, 34],
  chase: [0, 1.45, 5.4, 0, 0.3, -6, 50],
  eyes: [0, 0.44, -0.03, 0, 0.2, -4, 66],
  back: [0.5, 0.45, 4.6, 0, 0.1, 1.9, 34],
};
const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
if (params.has("sheet")) {
  // Only a team's picture: `sheet=3`, with `dirt` what a race leaves on it.
  const flat = new OffscreenCanvas(2032, 1016);
  const ink = flat.getContext("2d")!;
  paintTeam(ink, 2032, 1016, TEAMS[n("sheet", 0)]!);
  const dirt = new OffscreenCanvas(1024, 512);
  paintDirt(dirt.getContext("2d")!, 1024, 512);
  ink.globalAlpha = n("dirt", 0);
  ink.drawImage(dirt, 0, 0, 2032, 1016);
  canvas.width = 2032;
  canvas.height = 1016;
  canvas.getContext("2d")!.drawImage(flat, 0, 0);
  await new Promise<void>((done) => Object.assign(globalThis, { drawn: 0, next: done }));
}
const begun = performance.now();
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "medium", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
const { environment, camera } = engine;
const [compass, up] = (params.get("sun") ?? "285,24")
  .split(",")
  .map((d) => (Number(d) * Math.PI) / 180) as [number, number];
environment.sun.direction = [
  Math.sin(compass) * Math.cos(up),
  Math.sin(up),
  -Math.cos(compass) * Math.cos(up),
];
environment.sun.color = [3.9, 3.1, 2.2];
environment.sky = n("sky", 3);
environment.clouds = n("clouds", 0.35);
environment.fogDensity = 0.00006;
environment.wetness = n("wet", 0);
environment.rain = n("rain", 0);

await loadSurfaces(engine, n("texels", 256));
const floor = new Mesher();
floor.box([0, -0.1, 0], [200, 0.1, 200]);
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
const who = (params.get("cars") ?? "0").split(",").map(Number);
words[Word.count] = CARS;
words[Word.own] = who[0]!;
words[Word.phase] = 1;
floats[OWN_AT + Own.wet] = n("wet", 0);
for (let car = 0; car < CARS; car++) {
  const o = car * CAR_STRIDE;
  const at = who.indexOf(car);
  words[Word.status + car] =
    n("compound", 0) |
    (at < 0 ? 1 << Status.gone : 0) |
    (params.has("lamp") ? 1 << Status.lamp : 0);
  words[Word.cars + car] = (at < 0 ? 0 : at) | (3 << 5) | (6 << 12);
  floats[o] = (at % 2 ? 1 : 0) * n("across", 2.6);
  floats[o + 1] = -GROUND;
  floats[o + 2] = Math.max(0, at) * n("gap", 3);
  floats[o + Car.rot + 3] = 1;
  floats[o + Car.steer] = n("steer", 0);
  floats[o + Car.wings] = n("wings", 0);
  floats[o + Car.aero] = n("aero", 1);
  floats[o + Car.wear] = n("wear", 0) + Math.max(0, at) * n("more", 0);
  floats[o + Car.rpm] = n("rpm", 11300);
  floats[o + Car.store] = 0.62;
  floats[o + Car.flow] = 0.8;
  floats[o + Car.speed] = n("speed", 71);
  floats[o + Car.discs] = floats[o + Car.discs + 1] = n("discs", 200);
  for (let w = 0; w < 4; w++) floats[o + Car.spin + w] = n("spin", 0);
}
// A straight road with nothing beside it.
const answer = new Float32Array(4096 * 8);
const road = {
  length: 4000,
  nodes: Array.from({ length: 1000 }, () => ({ left: { width: 6 }, right: { width: 6 } })),
  at(places: ArrayLike<number>) {
    for (let i = 0; i < places.length / 2; i++)
      answer.set([places[i * 2 + 1]!, 0, places[i * 2]! ? 4000 - places[i * 2]! : 0], i * 8);
    return answer;
  },
} as unknown as Road;
floats[who[0]! * CAR_STRIDE + Car.s] = 4000;

const inside = params.has("inside");
const part = await createCars({
  engine,
  sim: { floats, words },
  road,
  still: true,
  params: new URLSearchParams(),
  view: {
    camera: inside ? "cockpit" : "chase",
    car: who[0]!,
    team: n("team", who[0]! % 10),
    number: n("number", 0),
    helmet: n("helmet", -1),
    back: false,
    calm: false,
    ghost: params.has("ghost")
      ? Float32Array.of(n("across", 2.6) / 2, -GROUND, -n("ghost", 8), 0, 0, 0, 1, 0.1, 60)
      : null,
    line: false,
  },
} as unknown as Stage);
if (params.has("dirt")) for (let k = 0; k < 20; k++) part.update(1.6, 0, 0);

const views = (params.get("view") ?? "front").split(",");
const wait = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
const page = globalThis as unknown as { drawn: number; next(): void };
for (const [i, view] of views.entries()) {
  const [x, y, z, a, b, c, fov = 45] = (VIEWS[view] ?? view.split(":").map(Number)) as number[];
  camera.position.set([x! + floats[who[0]! * CAR_STRIDE]!, y! - GROUND, z!]);
  camera.target.set([a!, b! - GROUND, c!]);
  camera.fov = (fov * Math.PI) / 180;
  engine.lens.cut = true;
  for (let k = 0; k < n("settle", 10); k++) {
    part.update(1 / 60, 0.1, 0);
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
