/**
 * People alone on a plain floor, for `node lab.mjs`: `?view=face,body&settle=4&sun=210,25&tier=low`. `view` is a name
 * below or `x:y:z:x:y:z`, eye then target. `sun` is compass and height in degrees; people look along -Z, to the north.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Act, Hero } from "@vektor/longshadow-wasm";
import { Mesher } from "@vektor/shell";
import { createSurfaces } from "../surfaces";
import { createMaterials } from "./actor";
import { figure, type Name, NAMES } from "./cast";
import { mouldFigure } from "./figures";
import { createTam } from "./tam";
import { Villager } from "./villager";
import { STANCES } from "./work";

const VIEWS: Record<string, readonly number[]> = {
  face: [0.22, 1.64, -0.72, 0, 1.58, 0],
  front: [0, 1.6, -0.75, 0, 1.58, 0],
  side: [0.75, 1.6, -0.05, 0, 1.58, 0],
  body: [0.9, 1.35, -2.6, 0, 0.9, 0],
  back: [-1.1, 1.5, 2.6, 0, 0.9, 0],
  row: [-2.6, 1.5, -6.2, 0, 0.95, 0],
  flank: [-6, 1.3, -1, 0, 0.95, 0],
  crowd: [0, 2.1, -13, 0, 0.8, 1],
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

const [compass, up] = (params.get("sun") ?? "300,28")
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
floor.box([0, -0.1, 0], [12, 0.1, 12]);
const ground = engine.createTransforms(1);
ground.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.2, 0.19, 0.12], roughness: 0.95 }),
  transforms: ground,
  instances: new Uint32Array([0]),
});

/*
 * `strip` Tams in a row do `act` (a number of `Act`) at `v` metres per second, each `gap` seconds further on, after
 * `t` seconds. `turn` radians per second, `bits` as in `HeroBit`, `slope` in degrees, `up` metres per second.
 */
const start = performance.now();
const act = n("act", Act.ground);
const strip = n("strip", 1);
const materials = createMaterials(engine);
const wall = act === Act.climb || act === Act.mantle || act === Act.leap;
const slope = Math.tan((n("slope", 0) * Math.PI) / 180);
const heading = n("yaw", 0);
const plain = (_x: number, _y: number, z: number): number => -z * slope;
const cliff = (
  _x: number,
  _y: number,
  z: number,
  _dx: number,
  _dy: number,
  dz: number,
  max: number,
) => (dz < 0 ? Math.min(max, z + 0.36) : max);
/* `cast=all`, or names: villagers in rows of ten instead of Tam. `held`, `near` (Tam in front of them), `midnight`. */
const names = params.get("cast");
if (names) {
  const list = names === "all" ? NAMES : (names.split(",") as Name[]);
  const around = {
    dt: 1 / 60,
    time: 0,
    tam: new Float32Array([0, 1.6, -3]),
    light: new Float32Array([0, 1, -3]),
    lamp: false,
    busy: params.has("near"),
    midnight: params.has("midnight"),
  };
  list.forEach((name, i) => {
    const built = mouldFigure(figure(name), n("fine", 0.36));
    const who = new Villager(engine, materials, name, built, () => 0);
    who.dress(0, built);
    const row = Math.min(10, list.length);
    const [x, z] = [((i % 10) - (row - 1) / 2) * n("apart", 1.25), Math.floor(i / 10) * 1.9];
    who.put(x, 0, z, heading);
    if (!params.has("near")) around.tam[2] = -50;
    const held = params.has("held") && STANCES[name].held !== undefined;
    for (let f = 0; f <= (held ? 2 : n("t", 1) * 60 + i * 13); f++) {
      around.time = f / 60;
      who.update(around, held, 1);
    }
  });
}
for (let i = 0; i < (names ? 0 : strip); i++) {
  const x = (i - (strip - 1) / 2) * n("apart", 1.1);
  const tam = createTam(
    engine,
    materials,
    { ground: plain, ray: cliff },
    n("fine", strip > 1 ? 0.4 : 0.6),
  );
  if (i === 0) console.log(`Tam in ${(performance.now() - start).toFixed(0)} ms`);
  const floats = new Float32Array(32);
  const step = 1 / 60;
  const lead = 1;
  const frames = Math.round((lead + n("t", 1) + i * n("gap", 0.12)) / step);
  const v = n("v", 0);
  const lifts = n("up", 0);
  for (let f = 0; f <= frames; f++) {
    const left = (frames - f) * step;
    const own = f * step - lead;
    floats[Hero.yaw] = heading - n("turn", 0) * left;
    const [s, c] = [Math.sin(floats[Hero.yaw]!), Math.cos(floats[Hero.yaw]!)];
    floats[Hero.vel] = -s * v;
    floats[Hero.vel + 1] = lifts;
    floats[Hero.vel + 2] = -c * v;
    floats[Hero.pos] = x + s * v * left;
    floats[Hero.pos + 2] = wall ? 0 : c * v * left;
    floats[Hero.pos + 1] = (act ? n("lift", 0) : 0) - lifts * left - floats[Hero.pos + 2]! * slope;
    const l = Math.hypot(1, slope);
    floats[Hero.normal + 1] = wall ? 0 : 1 / l;
    floats[Hero.normal + 2] = wall ? 1 : slope / l;
    floats[Hero.act] = own < 0 ? Act.ground : act;
    floats[Hero.since] = own < 0 ? f * step : own;
    floats[Hero.bits] = own < 0 ? 0 : n("bits", 0);
    floats[Hero.breath] = n("breath", 1);
    floats[Hero.charge] = own < 0 ? 0 : n("charge", 0);
    floats[Hero.swing] = n("swing", 0);
    floats[Hero.lampPos] = x - 0.6;
    floats[Hero.lampPos + 2] = -0.4;
    floats[Hero.parasolPos] = x + 1;
    floats[Hero.bank] = n("bank", 0);
    tam.update(floats, step, f * step);
  }
}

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
