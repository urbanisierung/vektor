/** A winter market at blue hour: snow and ice in the last light, strings of bulbs, stalls, a town under snow. */
import { breathe } from "@vektor/shell";
import { Model } from "../look/kit";
import { buildGround } from "./frost/ground";
import { buildLight } from "./frost/light";
import { createPalette } from "./frost/plan";
import { type Glow, market, smallStall } from "./frost/stalls";
import { buildTown } from "./frost/town";
import type { Theme } from "./types";
import { drums, holly, lanterns, portcullis, sled } from "./frost/parts";
import { roaster } from "./frost/roaster";

export const frost: Theme = {
  carrier: sled,
  parts: { springs: drums, thorns: holly, pots: lanterns, gates: portcullis, stove: roaster },
  async build(kit, level) {
    const p = createPalette(kit);
    // In pieces along the way, so that what is out of the picture costs nothing.
    const models: Model[] = [];
    const at = (x: number): Model =>
      (models[Math.max(0, Math.floor((x + 12) / 30))] ??= new Model());
    const glows: Glow[] = [];
    await breathe();
    await buildGround(kit, level, p, at);
    await breathe();
    level.ledges.forEach((l, i) => smallStall(at(l.x), p, l, level, i, glows));
    for (const m of models) {
      if (m) await kit.settle(m);
    }
    await market(kit, level, p, glows);
    await breathe();
    const turn = await buildTown(kit, level, p);
    await breathe();
    const light = await buildLight(kit, level, p, glows);
    return {
      update(dt, time, x, y) {
        turn(time);
        light(dt, time, x, y);
      },
    };
  },
};
