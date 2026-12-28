/** Home on the night train: lit coaches, coal and brass, and a moonlit land that rushes by. */
import { breathe } from "@vektor/shell";
import { isLean } from "@vektor/engine";
import { type Kit, Model } from "../look/kit";
import { stack } from "./harbour/cargo";
import { slung, trolley } from "./train/carriers";
import {
  clerestory,
  coach,
  coupling,
  goods,
  lanterns,
  lookout,
  rack,
  rails,
  tender,
  wheels,
} from "./train/cars";
import { bigKettle, engine } from "./train/engine";
import { buildLand } from "./train/land";
import { buildLight } from "./train/light";
import { churns, door, gangways, plate, valves } from "./train/parts";
import { carsOf, createPalette, SPEED, tea } from "./train/plan";
import type { Theme } from "./types";

export const train: Theme = {
  carrier: (kit, mover) => (mover.stuff === "hook" ? slung(kit, mover) : trolley(kit, mover)),
  parts: { pads: gangways, pots: churns, gates: door, thorns: valves, stove: plate },
  async build(kit: Kit, level) {
    const p = createPalette(kit);
    const cars = carsOf(level);
    // In pieces along the way, so that what is out of the picture costs nothing.
    const models: Model[] = [];
    const at = (x: number): Model =>
      (models[Math.max(0, Math.floor((x + 12) / 34))] ??= new Model());
    for (const [i, car] of cars.entries()) {
      await breathe();
      const m = at(car.x);
      if (car.kind === "coach") coach(m, p, car, level, i);
      else if (car.kind !== "engine") goods(m, p, car, i);
      const next = cars[i + 1];
      if (next) coupling(m, p, car.x + car.w, next.x);
    }
    await breathe();
    const [body, dome] = level.solids.filter((s) => s.stuff === "engine");
    level.solids.forEach((s, i) => {
      if (s.y === 0) return;
      const m = at(s.x);
      if (s.stuff === "cargo") stack(m, tea(p), s, i);
      else if (s.stuff === "coal") tender(m, p, s);
      else if (s.stuff === "coach" && s.h > 5) {
        const below = cars.find((c) => s.x > c.x && s.x < c.x + c.w)!;
        lookout(m, p, s, below.top);
      } else if (s.stuff === "coach") clerestory(m, p, s);
    });
    level.ledges.forEach((l, i) => rack(at(l.x), p, l, level, i));
    await breathe();
    engine(at(body!.x), p, body!, dome!);
    bigKettle(at(body!.x), p);
    const lamps = new Model();
    const flames = lanterns(lamps, p, [
      [-6, 4],
      [5.6, 4],
      [17.6, 4],
      [92.6, 2],
      [108, 2],
      [118.6, 2],
      [201, 3],
      [223.6, 3],
    ]);
    kit.place(lamps);
    for (const m of models) {
      if (m) await kit.settle(m);
    }
    const steel = new Model();
    rails(steel, p, -160, 440);
    kit.place(steel, false);

    await breathe();
    const roll = wheels(kit, p, cars);
    await breathe();
    const land = buildLand(kit, p, isLean(kit.engine.context.quality.tier));
    await breathe();
    const light = buildLight(kit, level, p, cars, flames, land);
    return {
      update(dt, time, x, y) {
        roll(time * SPEED, x, 34);
        land.update(time, x);
        light(dt, time, x, y);
      },
    };
  },
};
