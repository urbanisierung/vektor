/** New York's landmarks and the worker that makes them. */
import type { LandmarkSet } from "./index";
import { MODELS } from "./models";

export const NEW_YORK_LANDMARKS: LandmarkSet = {
  models: MODELS,
  worker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
};
