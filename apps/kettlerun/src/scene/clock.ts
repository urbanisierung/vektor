/** Inside an old tower clock on a late afternoon: dials of milk glass with the sun behind them, wheels, bells, oak. */
import { breathe } from "@vektor/shell";
import { buildGround } from "./clock/ground";
import { buildLight } from "./clock/light";
import { gates, pots, stove, thorns } from "./clock/parts";
import { createPalette } from "./clock/plan";
import { buildTower } from "./clock/tower";
import { carrier, works } from "./clock/wheels";
import type { Theme } from "./types";

export const clock: Theme = {
  carrier,
  // `pads`: this level has none; as a part the wheels get the world, whose clock they go by.
  parts: { pads: works, gates, thorns, stove, pots },
  async build(kit, level) {
    const p = createPalette(kit);
    await breathe();
    await buildTower(kit, level, p);
    await breathe();
    await buildGround(kit, level, p);
    await breathe();
    const light = buildLight(kit, level);
    return {
      update(_dt, time, x) {
        light(time, x);
      },
    };
  },
};
