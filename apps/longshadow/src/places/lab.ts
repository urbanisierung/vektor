/**
 * One place on a piece of its ground, for `node lab.mjs`: `?place=1&hour=3&view=x:y:z:x:y:z`, eye then target, and an hour if
 * wanted. With
 * `local` both are measured from the middle of the place, y from its level. `lamp`: a lamp at the eye. `flags=1,2`
 * sets flags first; `ticks` lets the world go on; `texels` a side of the surfaces, few because painting them is slow.
 */
import { createEngine, LightKind, setLight, type Tier } from "@vektor/engine";
import { CommandKind, Flag, LAYOUT, openValley } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url";
import { loadSim } from "@vektor/shell";
import { createSky } from "../sky";
import { createSurfaces } from "../surfaces";
import { VIEWS } from "../views";
import { createPlaces } from "./index";
import { RUIN } from "./kit/ruin-surfaces";
import { HOUSE } from "./kit/surfaces";

/** Middle of each place, x, y, z, as in map.rs. */
const MIDDLES = [
  [-420, 46, 420],
  [0, 96, 0],
  [-400, 31, 150],
  [-560, 86, -480],
  [60, 236, -700],
  [430, 68, -115],
  [620, 90, 380],
  [150, 38, 770],
] as const;

const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: n("scale", 1) },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
createSurfaces(engine, n("texels", 256), n("place", 0) === 0 ? [HOUSE] : [HOUSE, RUIN]);
await engine.context.device.queue.onSubmittedWorkDone();
console.log(`surfaces after ${performance.now().toFixed(0)} ms`);
const sim = await loadSim(fetch(wasm), LAYOUT);
const valley = openValley(sim);
const place = n("place", 0);
const middle = MIDDLES[place]!;
sim.solo(0, 1, place, 1);
for (const f of (params.get("flags") ?? "").split(",").filter(Boolean))
  valley.command(CommandKind.setFlag, Number(f));
const hour = n("hour", 0);
if (hour > 0) {
  valley.command(CommandKind.setFlag, Flag.HOURS + hour);
  valley.command(CommandKind.turnTo, hour);
}
for (let i = 0; i < n("ticks", 200); i++) sim.step();
sim.view(1);

const sky = createSky(engine, sim);
const start = performance.now();
const places = createPlaces(engine, sim, valley);
console.log(`places in ${(performance.now() - start).toFixed(0)} ms`);
sky.update(0, 0);
places.update(0, 0);
engine.environment.fogDensity = 0.0006;

// The ground, 4 m apart near by; the Needle's shadow comes from its own mesh.
{
  const { side, spacing, heights } = valley;
  const reach = n("land", 180);
  const half = ((side - 1) * spacing) / 2;
  const at = (x: number, z: number): number => {
    const i = Math.min(side - 1, Math.max(0, Math.round((x + half) / spacing)));
    const j = Math.min(side - 1, Math.max(0, Math.round((z + half) / spacing)));
    return heights[j * side + i]!;
  };
  const step = spacing * Math.max(1, Math.round(reach / 120));
  const count = Math.floor((2 * reach) / step);
  const vertices = new Float32Array((count + 1) ** 2 * 8);
  const indices: number[] = [];
  for (let j = 0; j <= count; j++)
    for (let i = 0; i <= count; i++) {
      const x = Math.round((middle[0] - reach + i * step) / spacing) * spacing;
      const z = Math.round((middle[2] - reach + j * step) / spacing) * spacing;
      const [dx, dz] = [at(x + step, z) - at(x - step, z), at(x, z + step) - at(x, z - step)];
      const l = Math.hypot(dx, 2 * step, dz);
      const k = j * (count + 1) + i;
      vertices.set([x, at(x, z), z, -dx / l, (2 * step) / l, -dz / l, 0, 0], k * 8);
      if (i < count && j < count)
        indices.push(k, k + count + 1, k + count + 2, k, k + count + 2, k + 1);
    }
  const ground = engine.createTransforms(1);
  ground.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  engine.addBatch({
    mesh: engine.addMesh({ vertices, indices: new Uint32Array(indices) }),
    material: engine.addMaterial({ baseColor: [0.13, 0.13, 0.06], roughness: 0.95 }),
    transforms: ground,
    instances: new Uint32Array([0]),
  });
}

// Lake and sea, flat.
for (const [x, y, z, w, d] of [
  [-600, 28, 110, 190, 140],
  [150, -0.15, 1050, 600, 190],
] as const) {
  const sheet = engine.createTransforms(1);
  sheet.write(new Float32Array([w, 0, 0, 0, 0, 1, 0, 0, 0, 0, d, 0, x, y, z, 1]));
  engine.addBatch({
    mesh: engine.addMesh({
      vertices: new Float32Array(
        [-1, 1, 1, 1, 1, -1, -1, -1].flatMap((v, i, a) =>
          i % 2 ? [] : [v, 0, a[i + 1]!, 0, 1, 0, 0, 0],
        ),
      ),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    }),
    material: engine.addMaterial({ baseColor: [0.03, 0.06, 0.055], roughness: 0.08 }),
    transforms: sheet,
    instances: new Uint32Array([0]),
  });
}

const views = (params.get("view") ?? "").split(",");
const state = globalThis as unknown as { drawn: number; next(): void };
state.drawn = -1;
const { camera } = engine;
camera.fov = n("fov", 60) * (Math.PI / 180);
const lamp = params.has("lamp");
const draw = async (i: number): Promise<void> => {
  const named = VIEWS[views[i]!];
  const pose = named ? [...named.eye, ...named.at] : views[i]!.split(":").map(Number);
  const o = !named && params.has("local") ? [...middle, ...middle] : [0, 0, 0, 0, 0, 0, 0];
  const p = pose.map((v, k) => v + o[k]!);
  camera.position.set(p.slice(0, 3));
  camera.target.set(p.slice(3, 6));
  if (!named && pose[6] !== undefined) {
    valley.command(CommandKind.setFlag, Flag.HOURS + pose[6]);
    valley.command(CommandKind.turnTo, pose[6]);
    for (let t = 0; t < 1200; t++) sim.step();
    sim.view(1);
    sky.update(0, 0);
  }
  places.update(0, 0);
  places.update(0, 0);
  if (lamp)
    setLight(engine.lights, 0, {
      kind: LightKind.point,
      position: [p[0]!, p[1]! - 0.4, p[2]!],
      direction: [0, -1, 0],
      color: [9, 5.5, 2.4],
      range: 14,
    });
  for (let f = 0; f < n("settle", 5); f++) {
    engine.render(1 / 60);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
  console.log(`${views[i]} after ${(performance.now() - start).toFixed(0)} ms`);
  state.drawn = i;
};
state.next = () => {
  if (state.drawn + 1 < views.length) void draw(state.drawn + 1);
};
void draw(0);
