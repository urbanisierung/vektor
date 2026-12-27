/** What lies and hangs about: drops, sugar, tea lights, pots, pads, gates, warm air, thorns, the stove. Built in `things/`. */
import type { Event, World } from "../core/world";
import type { Kit } from "../look/kit";
import { drafts } from "./things/air";
import { drops, sugar } from "./things/drops";
import { candles, stove } from "./things/fire";
import { gates } from "./things/gates";
import { pads, thorns } from "./things/green";
import { pots } from "./things/pots";

export interface Things {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

export function createThings(kit: Kit, world: World): Things {
  const parts = [drops, sugar, candles, stove, pots, gates, pads, thorns, drafts].map((make) =>
    make(kit, world),
  );
  return {
    show(event) {
      for (const part of parts) part.show?.(event);
    },
    update(dt, time) {
      for (const part of parts) part.update(dt, time);
    },
  };
}
