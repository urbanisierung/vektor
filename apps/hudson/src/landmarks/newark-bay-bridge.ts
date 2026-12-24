/**
 * Newark Bay Bridge, 1956: a tied arch over the channel, its roadway hung under it, on long approaches of girders and concrete piers.
 */
import { deckOf, solidDeck } from "./kit/bridge";
import type { Model } from "./kit/model";
import { type P2, type V3 } from "./kit/shape";
import {
  columns,
  type Curve,
  lampRow,
  laterals,
  panels,
  slab,
  touchAlong,
  web,
} from "./span-parts";
import { roadway } from "./steel-bridge";

const deck = deckOf("newark-bay-bridge");
const [west, , , , east] = deck.stations as [number, number, number, number, number];
/** Half the arch's span and half the width between its sides. */
const END = 110;
const X = 14;
const arc: Curve = (z) => 1 - (z / END) ** 2;
const top: Curve = (z) => deck.y(z) + 2.5 + 38 * arc(z);
const under: Curve = (z) => deck.y(z) - 0.8 + 33 * arc(z);

export const newarkBay: Model = {
  id: "newark-bay-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 2800,
  build(kit) {
    const zs = panels(-END, END, 16);
    const high = zs.filter((z) => under(z) - deck.y(z) > 8);
    for (const x of [-X, X]) {
      web(kit, "linePale", {
        x,
        stations: zs,
        low: under,
        high: top,
        chord: 0.8,
        member: 0.32,
        lean: (z) => (z < 0 ? 1 : -1),
      });
      zs.slice(1, -1).forEach((z, i) => {
        const path: V3[] = [
          [x, deck.y(z), z],
          [x, under(z), z],
        ];
        kit.near("linePale").line(path, 0.22);
        if (i % 3 === 1) kit.far("linePale").line(path, 0.3);
      });
      touchAlong(kit, x, panels(-END, END, 6), (z) => top(z) - 2, 2, 5);
    }
    laterals(kit, "linePale", X, high, top, 0.3);
    lampRow(kit, [-X, X], [-END, END], (z) => top(z) + 1.1, 14, "lineLamp", 0.12);

    const ends: P2 = [west, east];
    for (const x of [-6.4, 6.4]) roadway(kit, deck, ends, x, 12, 3);
    slab(kit, "steelGrey", deck, ends, 27, 0.8);
    for (const x of [-X + 2, X - 2]) slab(kit, "steelGrey", deck, ends, 0.9, 2.8, 0.82, x);
    for (const x of [-X, X]) slab(kit, "steelPale", deck, [-END, END], 1.2, 2.2, 0.2, x);
    for (const [from, out] of [
      [-END - 2, -1],
      [END + 2, 1],
    ] as const) {
      const reach = out < 0 ? from - west : east - from;
      const n = Math.floor(reach / 62);
      for (let i = 0; i <= n; i++) {
        const z = from + out * Math.min(i * 62, reach - 2);
        columns(
          kit,
          "concrete",
          [0, z],
          deck.y(z) - 3.5,
          i === 0 ? [X, 5, 8] : [8, 3, 3.6],
          i % 3 === 0,
        );
      }
    }
    lampRow(kit, [-13, 13], [west + 20, east - 20], (z) => deck.y(z) + 8, 55, "lineLampWarm", 0.2);
    solidDeck(kit, deck, ends, 27, 4, 1.5, 120);
  },
};
