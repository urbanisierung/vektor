import { type createScene } from "../renderer/scene";

export type Scene = ReturnType<typeof createScene>;

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
