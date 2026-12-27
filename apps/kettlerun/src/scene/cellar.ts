/** An old vaulted cellar: candles, a little cool day through barred windows, and all that a house keeps down there. */
import { buildGround } from "./cellar/ground";
import { buildLight } from "./cellar/light";
import { buildPieces, tray } from "./cellar/pieces";
import { createPalette } from "./cellar/plan";
import { buildProps } from "./cellar/props";
import { buildWalls } from "./cellar/walls";
import type { Theme } from "./types";

export const cellar: Theme = {
  carrier: (kit, mover) => tray(createPalette(kit), mover),
  build(kit, level) {
    const p = createPalette(kit);
    buildWalls(kit, level, p);
    buildGround(kit, level, p);
    buildPieces(kit, level, p);
    buildProps(kit, level, p);
    const light = buildLight(kit, level);
    return {
      update(_dt, time, x) {
        light(time, x);
      },
    };
  },
};
