/** Which maker builds what on a lot. */
import { Zone } from "@vektor/wayleave-wasm";
import { civicYard } from "../../civic/yard";
import { flats } from "./flats";
import { homes } from "./homes";
import { industry } from "./industry";
import { offices } from "./offices";
import { site } from "./site";
import { boxOf, Ground, Kind, Stuff, type Yard } from "./kit";
import { shops } from "./shops";

export function build(y: Yard): void {
  const { lot, wide, deep } = y;
  const all = boxOf(0, deep / 2, wide, deep);
  if (lot.item > 0) return civicYard(y);
  if (lot.built < 1) return site(y);
  if (lot.zone === Zone.houses) return homes(y);
  if (lot.zone === Zone.offices) return offices(y);
  if (lot.zone === Zone.industry) return industry(y);
  if (lot.zone === Zone.flats) return flats(y);
  if (lot.zone === Zone.shops) return shops(y);
  y.area(Ground.paved, all);
  y.mass(boxOf(0, 3 + 6, wide - 1, 12), {
    kind: Kind.block,
    top: 4 + (lot.floors - 1) * 3.4 + 0.8,
    colour: 0xd9b98a,
    stuff: Stuff.plaster,
  });
}
