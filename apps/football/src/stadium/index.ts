/** The home team's ground. What is moulded once comes from a worker (`mould.ts`); what moves has a file of its own. */
import { type Engine, isLean, type MaterialId, type Transforms } from "@vektor/engine";
import type { Seats } from "../fans/seats";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { createFlags } from "./flags";
import { createGoals } from "./goals";
import { createBoards } from "./boards";
import { groundOf } from "./ground";
import type { Piece, Stuff } from "./kit";
import type { Moulded, Order } from "./mould";
import { createScreens } from "./screens";

/** Repeats of the water's texture, metres; and how fast it drifts. */
const WAVES = 24;
const CURRENT = 0.35;

const matrixAt = ([x, y, z]: readonly [number, number, number]): Float32Array<ArrayBuffer> =>
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

/** Puts pieces into the scene. */
function setter(engine: Engine) {
  const materials = new Map<string, MaterialId>();
  const drifting: Transforms[] = [];
  const instances = new Uint32Array([0]);
  return {
    drifting,
    put({
      stuff,
      at = [0, 0, 0],
      many,
      drifts,
      near,
      far,
      castsShadow,
      vertices,
      indices,
    }: Piece): void {
      const key = JSON.stringify(stuff);
      let material = materials.get(key);
      if (material === undefined) {
        const { surface, repeat: _, ...rest }: Stuff = stuff;
        material = engine.addMaterial({ ...rest, layer: surface ? SURFACES[surface]! : -1 });
        materials.set(key, material);
      }
      const count = many ? many.length / 16 : 1;
      const transforms = engine.createTransforms(count);
      transforms.write(many ?? matrixAt(at));
      if (drifts) drifting.push(transforms);
      engine.addBatch({
        mesh: engine.addMesh({ vertices, indices }),
        material,
        transforms,
        instances: many ? Uint32Array.from({ length: count }, (_, i) => i) : instances,
        ...(near !== undefined && { near }),
        ...(far !== undefined && { far }),
        ...(castsShadow !== undefined && { castsShadow }),
      });
    },
  };
}

export function createStadium(stage: Stage): Part & {
  /** All places in this ground, for `fans`. */
  seats: Promise<Seats>;
} {
  const { engine, fixture, places, params, still } = stage;
  const ground = groundOf(fixture.home);
  Object.assign(places, {
    gantry: [...ground.gantry],
    tunnel: [...ground.tunnel],
    benches: ground.benches.map((b) => [...b]),
    free: { ...ground.free },
    top: ground.top,
    radius: ground.radius,
  });
  const { put, drifting } = setter(engine);
  const waiting: Piece[] = [];
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const made = new Promise<Moulded>((resolve, reject) => {
    worker.addEventListener("message", ({ data }: MessageEvent<Moulded>) => resolve(data));
    worker.addEventListener("error", (e) => reject(new Error(`stadium: ${e.message}`)));
  });
  const order: Order = {
    club: fixture.home,
    lean: isLean(engine.context.quality.tier),
    only: params.get("only"),
  };
  worker.postMessage(order, []);
  const ready = made.then(({ pieces, ms }) => {
    worker.terminate();
    if (still) {
      const triangles = pieces.reduce((sum, { indices }) => sum + indices.length / 3, 0);
      console.log(`stadium: ${pieces.length} pieces, ${triangles} triangles, ${Math.round(ms)} ms`);
      for (const piece of pieces) put(piece);
    } else waiting.push(...pieces);
  });
  const moved = matrixAt([0, 0, 0]);
  const parts: Part[] = [
    createGoals(stage),
    createFlags(stage),
    createBoards(stage, ground),
    createScreens(stage, ground),
  ];
  return {
    seats: made.then(({ seats }) => seats),
    settle: () => ready,
    update(dt, time, cues) {
      for (const part of parts) part.update(dt, time, cues);
      // A few pieces a frame, so that none of them takes long.
      for (let i = 0; i < 3 && waiting.length > 0; i++) put(waiting.shift()!);
      if (drifting.length === 0) return;
      moved[12] = (time * CURRENT) % WAVES;
      for (const transforms of drifting) transforms.write(moved);
    },
  };
}
