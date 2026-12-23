/** All machines of the cluster in the building. The game makes them once and calls `update` every frame. */
import type { Engine } from "@vektor/engine";
import type { ClusterClient } from "../cluster/client";
import { createUnits } from "../pods/units";
import { createCabinets } from "./cabinets";
import { createCards } from "./cards";
import { createClocks } from "./clocks";
import { createConveyor } from "./conveyor";
import { createDesk } from "./desk";
import { createDials } from "./dials";
import { createDiplomas } from "./diplomas";
import { createFridge } from "./fridge";
import { createParcels } from "./parcels";
import { createRacks } from "./racks";
import { createRobot } from "./robot";
import { createShelves } from "./shelves";
import { createTanks } from "./tanks";
import { createTurnstiles } from "./turnstiles";
import { Seating } from "./seating";
import { Stage } from "./stage";
import { createSwitchboards } from "./switchboards";
import { type Info, Things } from "./things";
import type { Section, World } from "./world";

export type { Info } from "./things";

/** Metres within which small things move. */
const NEAR = 16;

export interface Machines {
  /** Once per frame. Does not allocate, except when the cluster has changed. */
  update(dt: number): void;
  /** What the player looks at, or null. `direction` has unit length. */
  inspect(from: ArrayLike<number>, direction: ArrayLike<number>): Info | null;
  /** Moves the player (x, feet, z) out of the machines. Call it in every step of the walk; does not allocate. */
  push(at: Float64Array, height: number, radius: number): void;
}

export function createMachines(
  engine: Engine,
  { view, onTraffic }: Pick<ClusterClient, "view" | "onTraffic">,
): Machines {
  const { position } = engine.camera;
  const world: World = {
    stage: new Stage(engine),
    effects: engine.effects,
    lights: engine.lights,
    view,
    seating: new Seating(view.get),
    things: new Things(),
    gauges: { nodes: {}, pods: {}, queues: {}, disks: {} },
    time: 0,
    eye: position,
    near(pose) {
      const x = pose.x - position[0]!;
      const y = pose.y - position[1]!;
      const z = pose.z - position[2]!;
      return x * x + z * z < NEAR * NEAR && Math.abs(y) < 4;
    },
  };
  const { seating, stage, things } = world;
  const boards = createSwitchboards(world);
  const desk = createDesk(world);
  const sections: Section[] = [
    createCabinets,
    () => boards,
    () => desk,
    createUnits,
    createCards,
    createClocks,
    createConveyor,
    createDials,
    createDiplomas,
    createFridge,
    createRacks,
    createRobot,
    createShelves,
    createTanks,
    createTurnstiles,
    () => createParcels(world, boards, desk),
  ].map((create) => create(world));
  view.onChange((changed, gone) => {
    seating.take(changed, gone, view.list("node").length);
    for (const section of sections) section.change?.(changed, gone);
    seating.clean();
  });
  onTraffic((traffic) => {
    if (traffic.gauges) world.gauges = traffic.gauges;
    for (const section of sections) section.traffic?.(traffic);
  });
  return {
    update(dt) {
      world.time += dt;
      for (let i = 0; i < sections.length; i++) sections[i]!.update?.(dt);
      stage.flush();
    },
    push: (at, height, radius) => things.push(at, height, radius),
    inspect: (from, direction) => things.inspect(from, direction),
  };
}
