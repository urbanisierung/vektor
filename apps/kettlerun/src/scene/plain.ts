/** Boxes: for what no theme has a shape for yet. */
import type { Level, Mover, Stuff } from "../core/level";
import { type Kit, Model } from "../look/kit";

const COLOURS: Readonly<Record<Stuff, number>> = {
  bank: 0x6b8a4a,
  stone: 0x9a968c,
  brick: 0xa4604a,
  wood: 0x8a6a4a,
  pot: 0xb8643c,
  crate: 0xa88a5a,
  barrel: 0x7a5a3a,
  tile: 0xa8523a,
  chimney: 0x9a5a48,
  leaf: 0x6fa04a,
  plank: 0xa88a5a,
  shelf: 0x8a6a4a,
  pipe: 0xb87a4a,
  line: 0xe8e4da,
  gutter: 0x7a8a8a,
  coal: 0x2a2a2c,
  sill: 0xb0aca0,
};

export function plain(kit: Kit, level: Level, only?: readonly Stuff[]): void {
  const model = new Model();
  const of = (stuff: Stuff) => model.flat(kit.stuff.of("board", COLOURS[stuff]));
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

export function plainCarrier(kit: Kit, mover: Mover): Model {
  const model = new Model();
  model
    .flat(kit.stuff.of("board", COLOURS[mover.stuff]))
    .box([mover.w / 2, -0.14, 0], [mover.w / 2, 0.14, 1.1], 0.04);
  return model;
}
