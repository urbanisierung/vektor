import type { Engine } from "@vektor/engine";
import type { GameParts, Session, Sim } from "@vektor/shell";
import type { KettleSim } from "./core/sim";
import { createStill } from "./still";

export async function create(
  engine: Engine,
  sim: Sim,
  _session: Session,
  _still: boolean,
): Promise<GameParts> {
  return createStill(engine, sim as KettleSim);
}
