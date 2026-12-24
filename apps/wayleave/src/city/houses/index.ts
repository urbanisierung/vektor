/** Which maker builds what on a lot. */
import { ITEMS, Zone } from "@vektor/wayleave-wasm";
import { homes } from "./homes";
import { boxOf, Ground, Kind, Stuff, type Yard } from "./kit";

export function build(y: Yard): void {
  const { lot, wide, deep } = y;
  const all = boxOf(0, deep / 2, wide, deep);
  if (lot.built < 1) return y.area(Ground.earth, all);
  if (lot.item > 0) {
    // Until `civic` draws them.
    if (ITEMS[lot.item - 1] === "small-park") return y.area(Ground.grass, all);
    y.area(Ground.paved, all);
    return y.mass(boxOf(0, deep / 2, wide * 0.72, deep * 0.6), {
      kind: Kind.block,
      top: 8,
      colour: 0xd8d5cc,
    });
  }
  if (lot.zone === Zone.houses) return homes(y);
  y.area(Ground.paved, all);
  y.mass(boxOf(0, 3 + 6, wide - 1, 12), {
    kind:
      lot.zone === Zone.offices ? Kind.office : lot.zone === Zone.industry ? Kind.hall : Kind.block,
    top: 4 + (lot.floors - 1) * 3.4 + 0.8,
    colour: 0xd9b98a,
    stuff: Stuff.plaster,
  });
}
