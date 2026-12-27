/** What lies and hangs about: drops, sugar, tea lights, pots, pads, gates, warm air, thorns, the stove. Built in `things/`. */
import type { Event, World } from "../core/world";
import type { Kit } from "../look/kit";
import { drafts } from "./things/air";
import { drops, sugar } from "./things/drops";
import { candles, stove } from "./things/fire";
import { gates } from "./things/gates";
import { pads, thorns } from "./things/green";
import { pots } from "./things/pots";
import { springs } from "./things/springs";
import type { Make } from "./things/types";
import type { PartName, Theme } from "./types";

export interface Things {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

const USUAL: Readonly<Record<PartName, Make>> = {
  candles,
  stove,
  pots,
  gates,
  pads,
  springs,
  thorns,
  drafts,
};

export function createThings(kit: Kit, world: World, own: Theme["parts"] = {}): Things {
  const parts = [drops, sugar, ...Object.values({ ...USUAL, ...own })].map((make) =>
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
