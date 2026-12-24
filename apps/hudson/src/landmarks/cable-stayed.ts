/**
 * The two cable-stayed bridges of 2017 to 2019, each two roadways side by side on their own cables. Goethals: main span 274 m, each
 * roadway's pylons open in a V over it. Kosciuszko: one group of slender pylons over Newtown Creek, its cables violet by night.
 */
import { type Deck, deckOf, solidDeck } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rank, rect, type V3 } from "./kit/shape";
import type { LineName } from "./kit/stuffs";
import { columns, lampRow, slab } from "./span-parts";
import { beacon, roadway } from "./steel-bridge";

/** A leg that leans from x at one height to x at another. */
function leg(kit: Kit, z: number, a: P2, b: P2, [wa, da]: P2, [wb, db]: P2): void {
  kit.both("marble").walls(rect(a[0], z, wa, da), {
    from: a[1],
    to: b[1],
    into: rect(b[0], z, wb, db),
  });
  kit.solid([a[0], a[1], z], [b[0], b[1], z], wa, da);
}

/**
 * Cables from a pylon at (z, x(y)) to the roadway's edge, the first `from` metres along, the last `reach`: the farthest hangs
 * highest.
 */
function fan(
  kit: Kit,
  deck: Deck,
  stuff: LineName,
  z: number,
  edge: number,
  x: (y: number) => number,
  [low, high]: P2,
  [from, reach]: P2,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = low + (high - low) * t;
    const end = z + from + (reach - from) * t;
    const path: V3[] = [
      [edge, deck.y(end) + 0.4, end],
      [x(y), y, z],
    ];
    kit.near(stuff).line(path, 0.16, rank(i, 12));
    if (i % 3 === 2) kit.far(stuff).line(path, 0.16);
  }
}

/** Two roadways with their edge girders and the piers of the approaches. */
function decks(kit: Kit, deck: Deck, ends: P2, centre: number, wide: number): void {
  for (const side of [-centre, centre]) {
    roadway(kit, deck, ends, side, wide - 1.6, 4);
    slab(kit, "concrete", deck, ends, wide, 0.7, 0, side);
    for (const x of [-wide / 2 + 0.6, wide / 2 - 0.6])
      slab(kit, "concrete", deck, ends, 1.1, 1.8, 0.72, side + x);
  }
  lampRow(
    kit,
    [-centre - wide / 2, centre + wide / 2],
    ends,
    (z) => deck.y(z) + 4,
    30,
    "lineLampWarm",
    0.16,
  );
}

export function goethals(): Model {
  const deck = deckOf("goethals");
  const [north, tower0, , tower1, south] = deck.stations as [
    number,
    number,
    number,
    number,
    number,
  ];
  return {
    id: "goethals",
    marks: [deck.mark],
    at: deck.at,
    bearing: deck.bearing,
    far: 2000,
    build(kit) {
      const [centre, wide, top] = [14, 21.5, 92];
      decks(kit, deck, [north, south], centre, wide);
      for (const [z, out] of [
        [tower0, -1],
        [tower1, 1],
      ] as const) {
        const road = deck.y(z);
        for (const c of [-centre, centre]) {
          for (const s of [-1, 1]) {
            leg(kit, z, [c + s * 6.5, -5], [c + s * 12, road - 3], [3.6, 6], [3, 5]);
            leg(kit, z, [c + s * 12, road - 3], [c + s * 13.5, top], [3, 5], [1.7, 3]);
            const at = (y: number): number =>
              c + s * (12 + (1.5 * (y - road + 3)) / (top - road + 3));
            for (const reach of [132, -132])
              fan(
                kit,
                deck,
                "lineWhite",
                z,
                c + s * (wide / 2 - 0.3),
                at,
                [road + 24, top - 2],
                [Math.sign(reach) * 16, reach],
                10,
              );
            beacon(kit, [c + s * 13.5, top + 0.8, z]);
          }
          kit.both("marble").box([c, road - 4, z], [23, 2.6, 3.4]);
        }
        // Where the side span ends, and the approach behind it.
        for (const d of [135, 165, 186])
          for (const c of [-centre, centre])
            columns(kit, "concrete", [c, z + out * d], deck.y(z + out * d) - 2.6, [5, 2.6, 3]);
      }
      for (const c of [-centre, centre])
        solidDeck(
          kit,
          { ...deck, path: (a, b, s, _, lift) => deck.path(a, b, s, c, lift) },
          [north, south],
          wide,
          3,
          1.5,
          110,
        );
    },
  };
}

export function kosciuszko(): Model {
  const deck = deckOf("kosciuszko");
  const [north, , south] = deck.stations as [number, number, number];
  return {
    id: "kosciuszko",
    marks: [deck.mark],
    at: deck.at,
    bearing: deck.bearing,
    build(kit) {
      const [centre, wide, top, z] = [12.6, 22, 92, 92];
      decks(kit, deck, [north, south], centre, wide);
      const road = deck.y(z);
      for (const c of [-centre, centre]) {
        for (const s of [-1, 1]) {
          const x = c + s * 11.6;
          leg(kit, z, [x, -5], [x, road - 2], [2.6, 6], [2.2, 5.4]);
          leg(kit, z, [x, road - 2], [x, top], [2.2, 5.4], [1.4, 2.8]);
          const at = (): number => x;
          const edge = c + s * (wide / 2 - 0.3);
          fan(kit, deck, "lineViolet", z, edge, at, [road + 26, top - 2], [-18, -178], 12);
          fan(kit, deck, "lineViolet", z, edge, at, [road + 26, top - 2], [14, 76], 12);
          beacon(kit, [x, top + 0.8, z]);
        }
        kit.both("marble").box([c, road - 4, z], [21, 2.4, 3]);
      }
      for (const d of [-192, -228, -254, 80, 122, 162])
        for (const c of [-centre, centre])
          columns(kit, "concrete", [c, d], deck.y(d) - 2.6, [5, 2.6, 3]);
      for (const c of [-centre, centre])
        solidDeck(
          kit,
          { ...deck, path: (a, b, s, _, lift) => deck.path(a, b, s, c, lift) },
          [north, south],
          wide,
          3,
          1.5,
          110,
        );
    },
  };
}
