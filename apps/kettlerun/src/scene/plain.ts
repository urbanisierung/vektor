/** Boxes: for what no theme has a shape for yet. */
import type { Level, Mover, Stuff } from "../core/level";
import { type Kit, Model } from "../look/kit";
import type { Theme } from "./types";

const colour = (stuff: Stuff): number =>
  [...stuff].reduce((n, c) => (n * 31 + c.charCodeAt(0)) & 0x7f7f7f, 7) + 0x303030;

function build(kit: Kit, level: Level, only?: readonly Stuff[]): void {
  const model = new Model();
  const of = (stuff: Stuff) => model.flat(kit.stuff.of("board", colour(stuff)));
  const wanted = (p: { stuff: Stuff }): boolean => !only || only.includes(p.stuff);
  for (const s of level.solids)
    if (wanted(s))
      of(s.stuff).box([s.x + s.w / 2, s.y + s.h / 2, 0], [s.w / 2, s.h / 2, 1.6], 0.05);
  for (const l of level.ledges)
    if (wanted(l)) of(l.stuff).box([l.x + l.w / 2, l.y - 0.12, 0], [l.w / 2, 0.12, 1.1], 0.03);
  for (const r of level.ramps)
    if (wanted(r))
      of(r.stuff).prism(
        [
          [r.x, r.base],
          [r.x + r.w, r.base],
          [r.x + r.w, r.y1],
          [r.x, r.y0],
        ],
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        1.6,
      );
  kit.place(model);
}

function carrier(kit: Kit, mover: Mover): Model {
  const model = new Model();
  model
    .flat(kit.stuff.of("board", colour(mover.stuff)))
    .box([mover.w / 2, -0.14, 0], [mover.w / 2, 0.14, 1.1], 0.04);
  return model;
}

export const plain: Theme = {
  carrier,
  build(kit, level) {
    build(kit, level);
    const { environment } = kit.engine;
    environment.rain = environment.wetness = 0;
    return { update() {} };
  },
};
