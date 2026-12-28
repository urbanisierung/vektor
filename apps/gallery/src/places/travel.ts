/** The ride: doors shut, the car hums, the world outside is exchanged, doors open. */
import type { Session } from "@vektor/shell";
import type { Engine } from "@vektor/engine";
import { PAGES } from "../art/stream";
import { type FloorId, floorOf } from "./floors";
import type { World } from "./world";

/** Seconds from the button to the dark, and how long the dark takes. */
const RIDE = 2.6;
const DARK = 0.7;
/** The places show far fewer pictures than the museum. */
const FEW = { phone: 4, low: 5, medium: 7, high: 10, ultra: 12 } as const;
export const pagesFor = (id: FloorId): Readonly<Record<keyof typeof PAGES, number>> =>
  id === "museum" ? PAGES : FEW;

export interface TravelEvents {
  /** The dark with the name of the place in it. */
  veil(floor: ReturnType<typeof floorOf> | null): void;
  /** Builds the world and puts the visitor into its lift. */
  enter(engine: Engine, id: FloorId): Promise<void>;
  arrived(): void;
}

export interface Travel {
  /** 0 standing, 1 on the way: for the hum and the trembling. */
  readonly speed: number;
  readonly busy: boolean;
  to(id: FloorId, from: World): void;
  update(dt: number): void;
}

export function createTravel(session: Session, on: TravelEvents): Travel {
  let goal: FloorId | null = null;
  let time = 0;
  let speed = 0;
  let dark = false;
  let gone = false;
  let world: World | null = null;
  return {
    get speed() {
      return speed;
    },
    get busy() {
      return goal !== null;
    },
    to(id, from) {
      if (goal || id === from.id) return;
      goal = id;
      time = 0;
      dark = gone = false;
      world = from;
      from.lift.busy = true;
    },
    update(dt) {
      const moving = goal !== null && world!.lift.open === 0;
      speed += ((moving ? 1 : 0) - speed) * (1 - Math.exp(-3 * dt));
      if (!moving || !goal) return;
      time += dt;
      if (!dark && time > RIDE - DARK) {
        dark = true;
        on.veil(floorOf(goal));
      }
      if (gone || time < RIDE) return;
      gone = true;
      const id = goal;
      session.move = {
        picturePages: pagesFor(id),
        arrive: (engine) => on.enter(engine, id),
        arrived() {
          goal = null;
          world = null;
          on.arrived();
        },
      };
    },
  };
}
