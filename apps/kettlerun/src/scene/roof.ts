/** Over the roofs of an old town on a golden evening: tiles, chimneys, washing, a clock tower, the town below. */
import { addLight, isLean, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { Level } from "../core/level";
import { Model } from "../look/kit";
import type { Theme } from "./types";
import { gableRoof, gableTop, home, longRoof, perch } from "./roof/houses";
import { createStock, type Stock } from "./roof/stock";
import { chimney, sill, tower } from "./roof/stacks";
import { town } from "./roof/town";
import { cradle, washing } from "./roof/washing";

let stock: Stock | undefined;

/** How high the way is over x, for what stands behind it. */
function profile({ solids, ramps }: Level): (x: number) => number {
  const known: (readonly [number, number])[] = [];
  for (const b of solids)
    if (b.stuff === "tile") known.push([b.x, b.y + b.h], [b.x + b.w, b.y + b.h]);
  for (const r of ramps) known.push([r.x, r.y0], [r.x + r.w, r.y1]);
  known.sort((a, b) => a[0] - b[0]);
  return (x) => {
    let i = known.findIndex(([at]) => at > x);
    if (i < 0) i = known.length;
    const [a, b] = [known[Math.max(0, i - 1)]!, known[Math.min(known.length - 1, i)]!];
    const t = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
    return a[1] + (b[1] - a[1]) * t;
  };
}

export const roof: Theme = {
  carrier: (kit, mover) => cradle(kit, (stock ??= createStock(kit)), mover),
  build(kit, level) {
    const { engine } = kit;
    const { environment, effects, lens, lights } = engine;
    const s = (stock = createStock(kit));
    const lean = isLean(engine.context.quality.tier);
    const base = level.solids[0]!.y;

    // In pieces along the way, so that what is out of the picture costs nothing.
    const models: Model[] = [];
    const at = (x: number): Model =>
      (models[Math.max(0, Math.floor((x + 12) / 40))] ??= new Model());
    level.solids.forEach((b, i) => {
      const m = at(b.x);
      const top = b.y + b.h;
      if (b.stuff === "chimney")
        chimney(
          m,
          s,
          b,
          level.drafts.find((d) => d.up && d.x >= b.x && d.x < b.x + b.w),
        );
      else if (b.stuff === "brick")
        tower(
          m,
          s,
          b,
          kit.stuff.of("enamel", 0xf6e8c8, { emissive: [0.34, 0.24, 0.12] }),
          kit.stuff.of("metal", 0x1f1d22),
        );
      else if (b.w < 4) gableTop(m, s, b.x, b.w, top, b.y);
      else longRoof(m, s, b.x, b.w, top, b.y, i + 1);
    });
    level.ramps.forEach((r, i) => gableRoof(at(r.x), s, r, i + 1));
    for (const l of level.ledges) {
      const m = at(l.x);
      if (l.stuff === "sill") sill(m, s, l.x, l.y, l.w);
      if (l.stuff !== "gutter") continue;
      const left = Math.max(
        ...level.ramps.map((r) => r.x + r.w).filter((x) => x <= l.x),
        ...level.solids.map((b) => b.x + b.w).filter((x) => x <= l.x),
      );
      const right = Math.min(...level.solids.map((b) => b.x).filter((x) => x >= l.x + l.w));
      perch(m, s, l.x, l.w, l.y, left, right, base);
    }
    home(at(level.goal[0]), s, level.goal[0] + 1, level.goal[1]);
    const ropes = new Model();
    const cloths = washing(
      kit,
      ropes,
      s,
      level.ledges.filter((l) => l.stuff === "line"),
      base - 8,
    );
    // What the cradles hang from, over the picture.
    const beams = ropes.flat(s.beam);
    for (const m of level.movers)
      beams.box(
        [m.x + (m.w + m.dx) / 2, m.y + Math.max(0, m.dy) + 20, 0],
        [(m.w + m.dx) / 2 + 2, 0.3, 0.3],
        0.05,
      );
    kit.place(ropes);
    for (const m of models) if (m) kit.place(m);

    const flues = town(kit, s, profile(level), lean);
    flues.push([level.goal[0] + 4.2, level.goal[1] + 10.6, -7.3]);

    // Low from the left and a little from behind: rims on everything, and light that grazes the tiles.
    const sun = [-0.82, 0.29, -0.4];
    const long = Math.hypot(...sun);
    environment.sun.direction = [sun[0]! / long, sun[1]! / long, sun[2]! / long];
    environment.sun.color = [8.2, 4.7, 2.1];
    environment.sky = 5.5;
    environment.exposure = 1;
    lens.lit = [0.05, 0.01, -0.05];
    lens.shade = [0.01, 0, 0.02];
    lens.saturation = 0.12;
    environment.rain = environment.wetness = 0;
    environment.clouds = 0.36;
    environment.drift = [9, 2];
    environment.fogDensity = 0.0056;
    environment.wind = [3.4, 0.4];
    // What the town throws back at the side that faces the camera; it goes along.
    const fill =
      addLight(lights, {
        kind: LightKind.point,
        position: [0, 0, 14],
        direction: [0, 1, 0],
        color: [210, 150, 98],
        range: 46,
        noAir: true,
      }) * LIGHT_FLOATS;

    effects.plumes([
      {
        form: 0,
        color: [0.62, 0.56, 0.52],
        thick: 0.42,
        size: 0.3,
        grows: 1.5,
        life: 6.5,
        rise: 0.5,
        drag: 0.3,
        carry: 1,
        spread: 0.14,
      },
    ]);
    const smoke = (dt: number, x: number): void => {
      for (let i = 0; i < flues.length; i++) {
        const [fx, fy, fz] = flues[i]!;
        if (Math.abs(fx - x) > 14 - fz * 0.7) continue;
        effects.plume(0, fx, fy, fz, 0.9, 1.1, 0, 14 * dt, fy - 4);
      }
    };
    let fresh = true;
    return {
      update(dt, time, x, y) {
        // It has been burning for a while when the picture opens.
        if (fresh) {
          fresh = false;
          for (let i = 0; i < 100; i++) {
            smoke(0.07, x);
            effects.undrawn(0.07);
          }
        }
        smoke(dt, x);
        lights.data[fill] = x + 4;
        lights.data[fill + 1] = y + 3;
        cloths.update(time);
      },
    };
  },
};
