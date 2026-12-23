/**
 * Henry Hudson Bridge, 1936: a plate-girder arch of 256 m over Spuyten Duyvil, two roadways one over the other, steel piers at the arch's
 * feet. Blue-grey.
 */
import { deckOf, solidDeck } from "./kit/bridge";
import type { Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { type Curve, lampRow, laterals, panels, slab, touchAlong } from "./span-parts";
import { braces, roadway } from "./steel-bridge";

const deck = deckOf("henry-hudson");
const [north, , south] = deck.stations as [number, number, number];
const END = 121;
const X = 9.4;
const UPPER = 6.6;
const rib: Curve = (z) => 40 - 31 * (z / END) ** 2;

export const henryHudson: Model = {
  id: "henry-hudson",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  build(kit) {
    const ends: P2 = [north, south];
    for (const x of [-X, X]) {
      for (const [shape, n] of [
        [kit.near("steelSlate"), 28],
        [kit.far("steelSlate"), 8],
      ] as const)
        shape.bars(
          panels(-END, END, n).map((z): V3 => [x, rib(z), z]),
          1.6,
          3.2,
        );
      panels(-END, END, 14).forEach((z, i) => {
        const [from, to] = [rib(z) + 1.4, deck.y(z) - 1.4];
        if (to - from < 1 || i === 0 || i === 14) return;
        kit.near("steelSlate").walls(rect(x, z, 0.9, 1.1), { from, to, top: false });
        kit.far("steelSlate").walls(rect(x, z, 0.9, 1.1), { from, to, top: false });
      });
      // The piers at the arch's feet, up to the upper deck.
      for (const z of [-END - 4, END + 4])
        for (const dz of [-3.5, 3.5]) {
          kit.both("steelSlate").walls(rect(x, z + dz, 2.2, 1.8), {
            from: 6,
            to: deck.y(z) - 1.4,
          });
          kit.solid([x, -5, z + dz], [x, deck.y(z), z + dz], 2.4);
        }
      touchAlong(kit, x, panels(-END, END, 8), rib, 2, 3.4);
    }
    for (const z of [-END - 3, END + 3]) {
      kit.both("graniteGrey").walls(rect(0, z, 27, 16), {
        from: -5,
        to: 7,
        into: rect(0, z, 25, 14),
      });
      const at = z + Math.sign(z) * 0.9;
      braces(
        kit.near("lineSlate"),
        (y): V3 => [-X, y, at],
        (y): V3 => [X, y, at],
        [7, deck.y(z) - 2],
        3,
        0.35,
      );
    }
    laterals(kit, "lineSlate", X, panels(-END, END, 14), rib, 0.3);

    for (const lift of [0, UPPER]) {
      roadway(kit, deck, ends, 0, 20.6, 6, -lift);
      slab(kit, "steelSlate", deck, ends, 22, 0.8, -lift);
      for (const x of [-11.2, 11.2]) {
        slab(kit, "steelSlate", deck, ends, 0.5, 1.7, 0.2 - lift, x);
        kit.near("lineSlate").line(deck.path(...ends, 14, x, lift + 1.3), 0.1);
      }
    }
    for (const z of panels(north + 2, south - 2, 30))
      for (const x of [-11.2, 11.2]) {
        const path: V3[] = [
          [x, deck.y(z), z],
          [x, deck.y(z) + UPPER - 1, z],
        ];
        kit.near("lineSlate").line(path, 0.25, 8.6);
      }
    lampRow(kit, [-11.2, 11.2], ends, (z) => deck.y(z) + UPPER + 4, 26, "lineLampWarm", 0.18);
    lampRow(kit, [-X - 1, X + 1], [-END, END], rib, 20, "lineLamp", 0.12);
    solidDeck(kit, deck, ends, 23, 2, UPPER + 1, 60);
  },
};
