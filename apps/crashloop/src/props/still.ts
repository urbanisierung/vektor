/** The props for a picture of one place: everything made and painted here, at once. */
import type { Engine } from "@vektor/engine";
import { placeProps } from "./make";
import { createPainter } from "./painter";
import { planProps } from "./plan";
import { createPropsWorld, type PropsWorld } from "./world";

export function createStillProps(engine: Engine, only: string | null): PropsWorld {
  const placed = placeProps().filter((p) => !only || p.area === only);
  const { plan, brushes } = planProps(placed);
  const world = createPropsWorld(engine, plan, createPainter(brushes), { still: true });
  world.show(new Set(placed.flatMap((p) => p.from ?? [])));
  return world;
}
