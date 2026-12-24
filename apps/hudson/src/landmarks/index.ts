/** What everybody knows of New York, as models. How to make one: README.md. */
import type { Engine, MaterialId } from "@vektor/engine";
import type { Pose } from "@vektor/shell";
import type { Part } from "../game";
import { SURFACES } from "../surfaces";
import { type Model, placer, yawOf } from "./kit/model";
import { type StuffName, STUFFS } from "./kit/stuffs";
import { MODELS } from "./models";
import type { Made } from "./worker";

const FAR = 1600;
const nothing = (): void => {};

export interface Landmarks extends Part {
  /** For stills: all of them are there. */
  ready: Promise<void>;
}

/** `?only=empire-state,chrysler` makes only these. */
export function createLandmarks(engine: Engine, params: URLSearchParams): Landmarks {
  const only = params.get("only")?.split(",");
  const wanted = MODELS.filter(({ id }) => !only || only.includes(id));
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
  /** One batch of the first that waits; true when that was its last. */
  const take = (): boolean => {
    const { id, pieces } = waiting[0]!;
    const model = wanted.find((m) => m.id === id)!;
    const piece = pieces.pop();
    if (piece) {
      const transforms = engine.createTransforms(1);
      const [s, c] = [Math.sin(yawOf(model.bearing)), Math.cos(yawOf(model.bearing))];
      transforms.write(new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, ...model.at, 1]));
      const { stuff, level, vertices, indices } = piece;
      const far = model.far ?? FAR;
      engine.addBatch({
        mesh: engine.addMesh({ vertices, indices }),
        material: material(stuff),
        transforms,
        instances,
        ...(level === "near" && { far }),
        ...(level === "far" && { near: far }),
      });
    }
    if (pieces.length > 0) return false;
    waiting.shift();
    if (model.live) parts.push(model.live(engine, placer(model)));
    return true;
  };

  let left = wanted.length;
  let resolve = nothing;
  const ready = new Promise<void>((done) => (resolve = done));
  if (left === 0) resolve();
  const still = params.has("shot") || params.has("bench");
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<Made>) => {
    waiting.push(data);
    if (!still) return;
    while (waiting.length > 0) if (take()) left--;
    if (left === 0) resolve();
  });
  worker.addEventListener("error", (e) => console.error(`landmarks: ${e.message}`));
  // The nearest first.
  const [x = 0, , z = 0] = engine.camera.position;
  const distance = ({ at }: Model): number => Math.hypot(at[0] - x, at[2] - z);
  const order = wanted.toSorted((a, b) => distance(a) - distance(b)).map(({ id }) => id);
  worker.postMessage(order, []);

  return {
    ready,
    update(dt, time) {
      // Never more than one piece in a frame.
      if (waiting.length > 0 && take() && --left === 0) worker.terminate();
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
