import { type EngineContext, type GrassDesc } from "../api";
import { type Scene } from "./scene";

export function createGrass(_ctx: EngineContext, _scene: Scene) {
  return {
    set(_grass: GrassDesc | null): void {},
  };
}
