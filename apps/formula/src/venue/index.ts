/** The circuit as a place: stands and hills with people, pits and paddock, screens, posts, boards. Models come from a worker. */
import { type Batch, isLean, type MaterialId, type Transforms } from "@vektor/engine";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { arrange, matrixOf } from "./arrange";
import { bankingIn, piecesOf } from "./banking";
import { createBoulevard } from "./boulevard";
import { bowlsIn, piecesOfBowl } from "./bowl";
import { createField } from "./field";
import { createFlares } from "./flares";
import { createFloodlights } from "./floodlights";
import { createMastLights } from "./masts";
import { createHelicopter } from "./helicopter";
import { createPlanes } from "./planes";
import { createScreens } from "./screens";
import { createSignals } from "./signals";
import { createStorm } from "./storm";
import type { Piece, Stuff } from "./kit";
import type { Moulded, Order } from "./mould";
import { createPeople, seatPeople } from "./people";
import { yardOf } from "./yard";

/** All instances of one model. */
export interface Placed {
  transforms: Transforms;
  matrices: Float32Array<ArrayBuffer>;
  batches: Batch[];
}

export async function createVenue(stage: Stage): Promise<Part> {
  const { engine, road, ground, circuit, params, still } = stage;
  const { venue } = circuit;
  // `off=venue` for stills of other parts.
  if (!ground || params.get("off")?.includes("venue")) return { update() {} };
  const lean = isLean(engine.context.quality.tier);
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const moulded = new Promise<Moulded>((resolve, reject) => {
    worker.addEventListener("message", ({ data }: MessageEvent<Moulded>) => resolve(data));
    worker.addEventListener("error", (e) => reject(new Error(`venue: ${e.message}`)));
    worker.postMessage({ lean } satisfies Order, []);
  });

  const materials = new Map<string, MaterialId>();
  const repainted = new Map(
    circuit.look?.venue?.map(([stuff, baseColor]) => [JSON.stringify(stuff), baseColor]),
  );
  const materialOf = (stuff: Stuff): MaterialId => {
    const key = JSON.stringify(stuff);
    let material = materials.get(key);
    if (material === undefined) {
      const { surface, repeat: _, ...as } = stuff;
      const rest = { ...as, baseColor: repainted.get(key) ?? as.baseColor };
      material = engine.addMaterial({ ...rest, layer: surface ? SURFACES[surface]! : -1 });
      materials.set(key, material);
    }
    return material;
  };
  const place = (matrices: Float32Array<ArrayBuffer>) => {
    const count = matrices.length / 16;
    const transforms = engine.createTransforms(count);
    transforms.write(matrices);
    return { transforms, instances: Uint32Array.from({ length: count }, (_, i) => i) };
  };
  const once = place(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const add = ({ stuff, vertices, indices }: Piece, at: typeof once, more = {}): Batch =>
    engine.addBatch({
      mesh: engine.addMesh({ vertices, indices }),
      material: materialOf(stuff),
      ...at,
      ...more,
    });

  for (const piece of yardOf(road, venue)) add(piece, once, { castsShadow: false });
  const banking = bankingIn(ground);
  if (banking) for (const piece of piecesOf(banking, ground, lean)) add(piece, once);
  for (const bowl of bowlsIn(ground))
    for (const piece of piecesOfBowl(bowl, lean)) add(piece, once);
  const places = arrange(road, ground, venue);
  const seated = seatPeople(road, ground, venue);
  const people = createPeople(stage, seated);
  const field = createField(stage, venue, seated);
  const { models } = await moulded;
  worker.terminate();
  const placed = new Map<string, Placed>();
  let triangles = 0;
  for (const [name, spots] of places) {
    const model = models[name];
    if (!model) {
      if (still) console.log(`venue: no model "${name}"`);
      continue;
    }
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach((spot, i) => matrixOf(spot, matrices, i * 16));
    const at = place(matrices);
    const batches: Batch[] = [];
    let near = 0;
    for (const { to, pieces } of model.levels) {
      for (const piece of pieces) {
        batches.push(add(piece, at, { near, far: to, castsShadow: model.castsShadow }));
        if (near === 0) triangles += (piece.indices.length / 3) * spots.length;
      }
      near = to;
    }
    placed.set(name, { transforms: at.transforms, matrices, batches });
  }
  if (still)
    console.log(`venue: ${places.size} models, ${Math.round(triangles)} triangles up close`);
  const parts: Part[] = [
    people,
    field,
    createSignals(stage, placed),
    createFloodlights(stage, ground),
    createMastLights(stage, ground),
    createFlares(stage, ground),
    createScreens(stage, placed.get("screen")),
    createHelicopter(stage, placed.get("helicopter")),
    createBoulevard(stage, placed),
    createPlanes(ground, venue, placed.get("airliner")),
    createStorm(stage),
  ];
  return {
    update(dt, time, cues) {
      for (const part of parts) part.update(dt, time, cues);
    },
  };
}
