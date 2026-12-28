/** A palm house at noon: white iron, wet panes, leaves as big as boats, and a kettle that is on its way home. */
import { breathe } from "@vektor/shell";
import { buildBeds } from "./glass/beds";
import { stove } from "./glass/goal";
import { buildHouse } from "./glass/house";
import { buildLight } from "./glass/light";
import { gates, pads, pots, springs, thorns } from "./glass/parts";
import { plant } from "./glass/planting";
import { basket } from "./glass/props";
import { createStock, floorOf } from "./glass/stock";
import type { Theme } from "./types";

export const glass: Theme = {
  carrier: (kit, mover) => basket(createStock(kit), mover),
  parts: { gates, pads, pots, springs, stove, thorns },
  async build(kit, level) {
    const s = createStock(kit);
    const floor = floorOf(level);
    await breathe();
    await buildHouse(kit, level, s, floor);
    await breathe();
    await buildBeds(kit, level, s);
    await breathe();
    await plant(kit, level, s, floor);
    await breathe();
    return buildLight(kit, level, s, floor);
  },
};
