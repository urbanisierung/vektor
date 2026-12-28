/** What everybody knows of New York, as models. How to make one: README.md. */
import type { Batch, Engine, MaterialId, MeshId, Transforms } from "@vektor/engine";
import type { Pose } from "@vektor/shell";
import type { Part } from "../game";
import { SURFACES } from "../surfaces";
import { type Model, placer, yawOf } from "./kit/model";
import { type StuffName, STUFFS } from "./kit/stuffs";
import { MODELS } from "./models";
import { nearWanted } from "./near";
import type { Made, Order } from "./serve";

const FAR = 1600;
const nothing = (): void => {};

export interface Landmarks extends Part {
  /** For stills: all of them are there. */
  ready: Promise<void>;
  /** For stills: also the close shapes around the camera, where they come and go. */
  settle(): Promise<void>;
}

/** What is there of a model where close shapes come and go. */
interface Held {
  model: Model;
  state: "none" | "ordered" | "held";
  near: { batch: Batch; mesh: MeshId }[];
  /** The far shapes once more, shown close by as long as the near ones are missing. */
  standIns: Batch[];
  live: boolean;
}

/** The models of a city, and the worker that makes them (`serve`). */
export interface LandmarkSet {
  models: readonly Model[];
  worker(): Worker;
}
const NEW_YORK: LandmarkSet = {
  models: MODELS,
  worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
};

/** `?only=empire-state,chrysler` makes only these. */
export function createLandmarks(
  engine: Engine,
  params: URLSearchParams,
  city: LandmarkSet = NEW_YORK,
): Landmarks {
  const only = params.get("only")?.split(",");
  const wanted = city.models.filter(({ id }) => !only || only.includes(id));
  // The close shapes of all together take 25 MB.
  const comeAndGo = engine.context.quality.tier === "phone";
  const materials = new Map<StuffName, MaterialId>();
  const material = (name: StuffName): MaterialId => {
    let id = materials.get(name);
    if (id === undefined) {
      const { surface, repeat: _, ...stuff } = STUFFS[name] as (typeof STUFFS)[StuffName];
      const layer = surface === undefined ? -1 : SURFACES[surface];
      if (layer === undefined) throw new Error(`no surface ${surface}`);
      materials.set(name, (id = engine.addMaterial({ ...stuff, layer })));
    }
    return id;
  };
  const parts: Part[] = [];
  const waiting: Made[] = [];
  const instances = new Uint32Array([0]);
  const places = new Map<Model, Transforms>();
  /** Where a model stands: one matrix for all its pieces. */
  const placeOf = (model: Model): Transforms => {
    let transforms = places.get(model);
    if (!transforms) {
      places.set(model, (transforms = engine.createTransforms(1)));
      const [s, c] = [Math.sin(yawOf(model.bearing)), Math.cos(yawOf(model.bearing))];
      transforms.write(new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, ...model.at, 1]));
    }
    return transforms;
  };
  const held = wanted.map((model): Held => ({
    model,
    state: "none",
    near: [],
    standIns: [],
    live: false,
  }));
  /** One batch of the first that waits; true when that was its last. */
  const take = (): boolean => {
    const { id, share, pieces } = waiting[0]!;
    const own = held.find(({ model }) => model.id === id)!;
    const { model } = own;
    const piece = pieces.pop();
    if (piece) {
      const { stuff, level, vertices, indices } = piece;
      const far = model.far ?? FAR;
      const mesh = engine.addMesh({ vertices, indices });
      const all = { mesh, material: material(stuff), transforms: placeOf(model), instances };
      const batch = engine.addBatch({
        ...all,
        ...(level === "near" && { far }),
        ...(level === "far" && { near: far }),
      });
      if (share === "near") {
        batch.visible = false; // until the last one is there
        own.near.push({ batch, mesh });
      } else if (share === "rest" && level === "far")
        own.standIns.push(engine.addBatch({ ...all, far }));
    }
    if (pieces.length > 0) return false;
    waiting.shift();
    if (share === "near") {
      own.state = "held";
      for (const { batch } of own.near) batch.visible = true;
      for (const batch of own.standIns) batch.visible = false;
    }
    if (share !== "rest" && model.live && !own.live) {
      own.live = true;
      parts.push(model.live(engine, placer(model)));
    }
    return true;
  };

  let left = wanted.length;
  let resolve = nothing;
  const ready = new Promise<void>((done) => (resolve = done));
  if (left === 0) resolve();
  const still = params.has("shot") || params.has("bench");
  const worker = city.worker();
  worker.addEventListener("message", ({ data }: MessageEvent<Made>) => {
    waiting.push(data);
    if (!still || left === 0) return;
    while (waiting.length > 0) if (take()) left--;
    if (left === 0) resolve();
  });
  worker.addEventListener("error", (e) => console.error(`landmarks: ${e.message}`));
  // The nearest first.
  const distance = ({ at }: Model): number => {
    const [x = 0, y = 0, z = 0] = engine.camera.position;
    return Math.hypot(at[0] - x, at[1] - y, at[2] - z);
  };
  const ids = wanted.toSorted((a, b) => distance(a) - distance(b)).map(({ id }) => id);
  const first: Order = { ids, share: comeAndGo ? "rest" : "all" };
  worker.postMessage(first, []);

  /** Fetches and drops close shapes. True: some are on their way. */
  const look = (): boolean => {
    let busy = false;
    for (const own of held) {
      const { far = FAR, ahead } = own.model;
      const wants = nearWanted(distance(own.model), far, own.state === "held", ahead);
      if (wants && own.state === "none") {
        own.state = "ordered";
        worker.postMessage({ ids: [own.model.id], share: "near" } satisfies Order, []);
      } else if (!wants && own.state === "held") {
        own.state = "none";
        for (const batch of own.standIns) batch.visible = true;
        for (const { batch, mesh } of own.near) {
          engine.removeBatch(batch);
          engine.removeMesh(mesh);
        }
        own.near.length = 0;
      }
      busy ||= own.state === "ordered";
    }
    return busy;
  };
  let frame = 0;

  return {
    ready,
    async settle() {
      await ready;
      if (!comeAndGo) return;
      while (look()) {
        while (waiting.length > 0) take();
        await new Promise((done) => setTimeout(done, 20));
      }
    },
    update(dt, time) {
      // Never more than one piece in a frame.
      if (waiting.length > 0 && take() && left > 0 && --left === 0 && !comeAndGo)
        worker.terminate();
      if (comeAndGo && !still && left === 0 && frame++ % 30 === 0) look();
      for (const part of parts) part.update(dt, time);
    },
  };
}

/**
 * Cameras around a model for stills: `shot=lm:chrysler:120:15:300:280`: from a bearing of 120 degrees, 15 above the horizon, 300 m away, looking at 280 m
 * over its foot; more may follow: metres right and back in the model's axes.
 */
export function landmarkViews(params: URLSearchParams): Record<string, Pose> {
  const views: Record<string, Pose> = {};
  for (const name of params.get("shot")?.split(",") ?? []) {
    const [lm, id, ...numbers] = name.split("@")[0]!.split(":");
    const model = lm === "lm" && MODELS.find((m) => m.id === id);
    if (!model) continue;
    const [bearing = 0, up = 15, away = 500, high = 0, right = 0, back = 0] = numbers.map(Number);
    const at = placer(model)([right, high, back]);
    const [b, u] = [(bearing * Math.PI) / 180, (up * Math.PI) / 180];
    const flat = Math.cos(u) * away;
    views[name.split("@")[0]!] = {
      eye: [at[0] + Math.sin(b) * flat, at[1] + Math.sin(u) * away, at[2] - Math.cos(b) * flat],
      at,
    };
  }
  return views;
}
