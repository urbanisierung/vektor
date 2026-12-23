import type { Engine } from "@vektor/engine";
import type { Sim } from "@vektor/shell";

export function createSound(_engine: Engine, _sim: Sim) {
  return { update(_frame: { dt: number; cues: number }): void {} };
}
