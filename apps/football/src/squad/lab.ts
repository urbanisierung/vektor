/**
 * People alone on a plain floor, for `node lab.mjs out.png "people=0,3&view=face,body"`. `people`: indices into the 25 of a match
 * (home 0..10, away 11..21, officials 22..24), or `all`. `view`: names below or `x:y:z:x:y:z`, eye then target. `level` 0..2 fixes the
 * level of detail, `sweat`, `dirt` 0..1, `sun` compass and height in degrees, `night` four floodlights instead, `turn` degrees, `stride` a run,
 * `hour` and `sky` light it as in the match, floodlights and fine shadows included,
 * `do` lets everybody move by a scene of scenes.ts, `do=run&v=6&t=1.5&gap=0.1`: the first is seen `t` seconds after the act began, each next one `gap` later.
 * `ball` shows the ball too, `mood` effort,joy,anger,pain.
 */
import { createEngine, LightKind, setLight, type Tier } from "@vektor/engine";
import { Match, Now } from "@vektor/football-wasm";
import { apply, bone, createRig, FOOT, P, standing } from "@vektor/people";
import { Mesher } from "@vektor/shell";
import { fixtureOf } from "../fixture";
import { floodsOf } from "../light/banks";
import { hourOf } from "../light/hours";
import { groundOf } from "../stadium/ground";
import { createCast } from "./cast";
import { Mover } from "./moves/mover";
import { blank, play, SCENES } from "./scenes";
import { soles } from "./soles";

const VIEWS: Record<string, readonly number[]> = {
  face: [0.25, 1.72, -0.95, 0, 1.68, 0],
  front: [0, 1.68, -0.8, 0, 1.67, 0],
  side: [0.9, 1.68, -0.05, 0, 1.67, 0],
  body: [0.9, 1.35, -2.9, 0, 0.92, 0],
  back: [-1.0, 1.5, 2.8, 0, 0.95, 0],
  legs: [0.7, 0.55, -1.3, 0, 0.35, 0],
  torso: [0.4, 1.4, -1.35, 0, 1.25, 0],
  row: [0, 1.5, -8, 0, 0.95, 0],
  faces: [0, 1.72, -4.2, 0, 1.68, 0],
  gantry: [0, 24, -62, 0, 1, 0],
};
const HIPS = bone("hips") * 3;
const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
const { environment, camera, lights } = engine;
const [compass, up] = (params.get("sun") ?? "300,28")
  .split(",")
  .map((d) => (Number(d) * Math.PI) / 180);
const night = params.has("night");
environment.sun.direction = [
  Math.sin(compass!) * Math.cos(up!),
  Math.sin(up!),
  -Math.cos(compass!) * Math.cos(up!),
];
environment.sun.color = night ? [0, 0, 0] : [3, 2.5, 1.9];
environment.sky = night ? 0.05 : 3.2;
environment.exposure = 0.9;
environment.fogDensity = 0.0004;
environment.wetness = environment.rain = n("rain", 0);
camera.fov = n("fov", 0.6);
if (night)
  for (const [x, z] of [
    [-55, -45],
    [55, -45],
    [-55, 45],
    [55, 45],
  ] as const) {
    const l = Math.hypot(x, 32, z);
    setLight(lights, lights.count++, {
      kind: LightKind.spot,
      position: [x, 32, z],
      direction: [-x / l, -32 / l, -z / l],
      color: [21000, 21500, 23000],
      range: 140,
      inner: 0.35,
      outer: 0.7,
      castsShadow: true,
    });
  }

const match = params.has("hour") ? hourOf(n("hour", 21), fixtureOf(params).sky) : undefined;
const floods =
  match && engine.setFloods(floodsOf(groundOf(fixtureOf(params).home), match.lamps > 0));
if (match && floods) {
  Object.assign(environment, match.environment);
  environment.sun.direction = [...match.sun.direction];
  environment.sun.color = [...match.sun.color];
  floods.power.fill(match.lamps);
  floods.haze = match.haze;
  floods.glare = match.glare;
  floods.glow = match.glow;
  engine.lens.shade = [...match.shade];
  engine.lens.lit = [...match.lit];
  engine.lens.contrast = match.contrast;
  engine.lens.saturation = match.saturation;
}

const floor = new Mesher();
floor.box([0, -0.1, 0], [30, 0.1, 30]);
const ground = engine.createTransforms(1);
ground.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.05, 0.11, 0.025], roughness: 0.95 }),
  transforms: ground,
  instances: new Uint32Array([0]),
});

const start = performance.now();
const asked = params.get("people") ?? "3";
const who =
  asked === "all" ? Array.from({ length: 25 }, (_, i) => i) : asked.split(",").map(Number);
const cast = await createCast(engine, fixtureOf(params), {
  people: who,
  levels: [n("level", 2) as 0 | 1 | 2],
});
await cast.ready;
console.log(`moulded in ${(performance.now() - start).toFixed(0)} ms`);
const wide = Math.min(who.length, n("columns", 11));
const rigs = who.map((i, k) => {
  const rig = createRig(cast.restOf(i));
  const pose = standing(rig);
  // `along`: one behind the other, to look at them from the side.
  const [side, row] = [
    ((k % wide) - (wide - 1) / 2) * n("apart", 0.85),
    Math.floor(k / wide) * 1.6,
  ];
  const [x, z] = params.has("along") ? [-row, -side] : [side, row];
  const share = n("stride", 0);
  if (share)
    for (const s of [0, 1]) {
      const a = share * Math.PI * 2 + s * Math.PI;
      const foot = P.foot + s * FOOT;
      pose[foot + 2]! += -Math.cos(a) * 0.5;
      pose[foot + 1]! += Math.max(0, Math.sin(a)) * 0.45;
    }
  apply(rig, pose, [x, 0, z], (n("turn", 0) * Math.PI) / 180);
  // Several, one after the other: `do=idle,run`.
  const scenes = (params.get("do") ?? "").split(",");
  const scene = SCENES[scenes[Math.floor((k * scenes.length) / who.length)]!];
  if (scene) {
    const seen = blank();
    const mover = new Mover(rig, i);
    const until = n("t", 1.5) + k * n("gap", 0.1);
    play(scene(n), Math.max(until, 0) + 1, seen, (t) => {
      if (t <= until) mover.update(seen, 0, Match.players, Now.players);
    });
    cast.pull(i, mover.pose[P.spine + 1]!, mover.pose[P.spine + 2]!);
    // Back to where they are looked at: as if a camera ran beside them.
    const [dx, dz] = [x - rig.at[HIPS]!, z - rig.at[HIPS + 2]!];
    for (let o = 0; o < rig.at.length; o += 3) {
      rig.at[o]! += dx;
      rig.at[o + 2]! += dz;
    }
  }
  floods?.casters.set([x, 0.95, z, 1.2], k * 4);
  if (floods) soles(floods.feet, k, rig);
  cast.look(i, n("sweat", 0.3), n("dirt", 0.15));
  return { i, rig };
});
const mood = (params.get("mood") ?? "0,0,0,0").split(",").map(Number);
cast.write();
const pose = (): void => {
  for (const { i, rig } of rigs) cast.show(i, rig, mood);
};
const views = (params.get("view") ?? "body").split(",");
const page = globalThis as unknown as { drawn: number; next(): void };
page.drawn = -1;
const draw = async (i: number): Promise<void> => {
  const at = VIEWS[views[i]!] ?? views[i]!.split(":").map(Number);
  camera.position.set(at.slice(0, 3));
  camera.target.set(at.slice(3));
  for (let f = 0; f < n("settle", 4); f++) {
    pose();
    engine.render(1 / 60);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
  console.log(
    `${views[i]}: ${engine.stats.drawCalls} draws, ${engine.stats.triangles} triangles, levels ${who.map((w) => cast.bodies.levelOf(w)).join("")}`,
  );
  page.drawn = i;
};
page.next = () => {
  if (page.drawn + 1 < views.length) void draw(page.drawn + 1);
};
void draw(0);
