/**
 * Bayonne Bridge, 1931: a parabolic arch truss of 504 m over the Kill Van Kull, its top 99 m over the water. The roadway, raised to 69 m in
 * 2019, hangs from the arch in the middle and stands on it at the sides.
 */
import { deckOf, solidDeck } from "./kit/bridge";
import type { Model } from "./kit/model";
import { type P2, rank, rect, type V3 } from "./kit/shape";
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

const deck = deckOf("bayonne-bridge");
const [north, , south] = deck.stations as [number, number, number];
/** The arch's bearings, and half the width between its two trusses. */
const END = 252;
const X = 14.4;
const lower: Curve = (z) => 81 - 73 * (z / END) ** 2;
const upper: Curve = (z) => 99 - 57 * (z / END) ** 2;

export const bayonne: Model = {
  id: "bayonne-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  build(kit) {
    const zs = panels(-END, END, 40);
    const clear = (of: Curve): number[] => zs.filter((z) => Math.abs(of(z) - deck.y(z)) > 7);
    for (const x of [-X, X]) {
      web(kit, "lineSlate", {
        x,
        stations: zs,
        low: lower,
        high: upper,
        chord: 0.95,
        member: 0.36,
        lean: (z) => (z < 0 ? -1 : 1),
      });
      // Hangers from the arch, posts on it.
      zs.forEach((z, i) => {
        const road = deck.y(z) - 1;
        const from = lower(z) > road ? lower(z) : upper(z) < road ? upper(z) : road;
        if (Math.abs(from - road) < 1) return;
        const path: V3[] = [
          [x, Math.min(from, road), z],
          [x, Math.max(from, road), z],
        ];
        const wide = from > road ? 0.18 : 0.45;
        kit.near("lineSlate").line(path, wide, rank(i, 12.6));
        if (i % 3 === 0) kit.far("lineSlate").line(path, wide);
      });
    }
    laterals(kit, "lineSlate", X, clear(upper), upper, 0.3);
    laterals(kit, "lineSlate", X, clear(lower), lower, 0.3);
    lampRow(kit, [-X, X], [-END, END], (z) => upper(z) + 1.2, 12.6, "lineLamp", 0.09);
    lampRow(
      kit,
      [-13, 13],
      [north + 10, south - 10],
      (z) => deck.y(z) + 6,
      36,
      "lineLampWarm",
      0.2,
    );

    const ends: P2 = [north, south];
    for (const x of [-6.6, 6.6]) roadway(kit, deck, ends, x, 12.4, 3);
    slab(kit, "concrete", deck, ends, 26.6, 2.2);
    for (const x of [-13.1, 0, 13.1])
      kit.near("concrete").bars(deck.path(north, south, 16, x, 0.55), 0.5, 1.1);
    for (const x of [-X, X]) {
      // Bearings on concrete.
      for (const z of [-END, END]) {
        const at = rect(x, z, 9, 20);
        kit.both("concrete").walls(at, { from: -6, to: 7.4, into: rect(x, z, 7.4, 17) });
        kit.near("concrete").walls(rect(x, z, 5, 8), { from: 7.4, to: 8.6 });
      }
    }
    for (const z of [north + 4, south - 4])
      columns(kit, "concrete", [0, z], deck.y(z) - 2.3, [9, 2.8, 4]);

    solidDeck(kit, deck, ends, 27, 3, 1.5, 70);
    for (const x of [-X, X]) {
      touchAlong(kit, x, panels(-END, END, 10), upper, 2, 2.5);
      touchAlong(kit, x, panels(-END, END, 10), lower, 2, 2.5);
      for (const z of [-END, END]) kit.solid([x, -5, z], [x, 8, z], 9, 20);
    }
    kit.both("lineLampRed").lamp([0, upper(0) + 2, 0], 0.5);
  },
};
