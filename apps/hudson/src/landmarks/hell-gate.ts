/**
 * Hell Gate Bridge, 1916: a two-hinged arch of 304 m for four railway tracks, its upper chord turned up again at the ends, between two
 * towers of stone 67 m high. Painted a deep red.
 */
import { deckOf, monotone, solidDeck } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { arch, type P2, rank, rect, type V3 } from "./kit/shape";
import { type Curve, laterals, panels, slab, touchAlong, web } from "./span-parts";

const deck = deckOf("hell-gate");
const [north, , south] = deck.stations as [number, number, number];
const road = deck.y(0);
/** Where the arch meets the towers, and half the width between its two trusses. */
const END = south - 13;
const X = 11.2;
const lower: Curve = (z) => 79 - 67 * (z / END) ** 2;
const shape = monotone(
  [0, 0.25, 0.5, 0.72, 0.88, 1].map((t) => t * END),
  [93, 89.6, 80.5, 68.5, 61.5, 63.5],
);
const upper: Curve = (z) => shape(Math.abs(z));

export const hellGate: Model = {
  id: "hell-gate",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  build(kit) {
    const zs = panels(-END, END, 22);
    for (const x of [-X, X]) {
      web(kit, "lineRed", {
        x,
        stations: zs,
        low: lower,
        high: upper,
        chord: 0.95,
        member: 0.42,
        lean: (z) => (z < 0 ? 1 : -1),
      });
      // Hangers where the arch is over the tracks, posts where it is under them.
      zs.forEach((z, i) => {
        const y = lower(z);
        if (Math.abs(y - road) < 2 || i === 0 || i === zs.length - 1) return;
        const path: V3[] = [
          [x, Math.min(y, road - 0.8), z],
          [x, Math.max(y, road), z],
        ];
        kit.near("lineRed").line(path, 0.3);
        if (i % 3 === 0) kit.far("lineRed").line(path, 0.4);
      });
    }
    laterals(kit, "lineRed", X, zs, upper, 0.3);
    laterals(
      kit,
      "lineRed",
      X,
      zs.filter((z) => Math.abs(lower(z) - road) > 9),
      lower,
      0.3,
    );
    for (const z of [north, south]) tower(kit, z);
    railway(kit);
    kit.both("lineLampRed").lamp([0, upper(0) + 1.6, 0], 0.5);

    solidDeck(kit, deck, [north, south], 27, 2.5, 1, 60);
    for (const x of [-X, X]) {
      touchAlong(kit, x, panels(-END, END, 6), upper, 2, 3);
      touchAlong(kit, x, panels(-END, END, 6), lower, 2, 3);
    }
  },
};

function tower(kit: Kit, z: number): void {
  const stone = kit.both("limestone");
  const lit = kit.both("floodStoneDim");
  stone.walls(rect(0, z, 44, 31), { from: -6, to: 6, into: rect(0, z, 43, 30) });
  stone.walls(rect(0, z, 45, 32), { from: 6, to: 8, bottom: true });
  stone.walls(rect(0, z, 41, 27.6), { from: 8, to: road - 3, into: rect(0, z, 37, 25) });
  stone.walls(rect(0, z, 38.4, 26.4), { from: road - 3, to: road - 1.2, bottom: true });
  // The storey of the tracks: an arched way through.
  const front = (steps: number): P2[] => [
    [-18, road - 1.2],
    ...arch(0, road - 1.2, 22.8, road + 7, road + 13, steps).toReversed(),
    [18, road - 1.2],
    [17.6, 60],
    [-17.6, 60],
  ];
  kit.near("floodStoneDim").plate(front(10), [], [0, 0, z], [1, 0, 0], [0, 1, 0], 24);
  kit.far("floodStoneDim").plate(front(2), [], [0, 0, z], [1, 0, 0], [0, 1, 0], 24);
  stone.walls(rect(0, z, 37.4, 26), { from: 60, to: 61.4, bottom: true });
  stone.walls(rect(0, z, 39, 27.6), { from: 61.4, to: 62.4, bottom: true });
  lit.walls(rect(0, z, 33, 22), { from: 62.4, to: 65.6 });
  stone.walls(rect(0, z, 34.6, 23.6), { from: 65.6, to: 67, bottom: true });
  const dark = kit.near("graniteGrey");
  for (const side of [-1, 1]) {
    // A row of small openings in the attic and under the cornice.
    for (let i = -4; i <= 4; i++)
      kit.near("black").box([i * 3, 63.9, z + side * 11.05], [1.3, 2.2, 0.16]);
    // Buttresses at the corners.
    for (const x of [-16.4, 16.4])
      dark.walls(rect(x, z + side * 12.4, 3.6, 2.2), {
        from: road - 1.2,
        to: 60,
        into: rect(x * 0.975, z + side * 12.2, 3.2, 1.6),
      });
    // A tall blind arch on each flank.
    dark.plate(
      arch(0, 9, 13, 31, 37, 8),
      [arch(0, 10.4, 10, 31, 35.4, 8)],
      [side * 19.7, 0, z],
      [0, 0, 1],
      [0, 1, 0],
      1.4,
    );
    kit
      .near("black")
      .plate(arch(0, 10.4, 3.4, 24, 26, 5), [], [side * 19.9, 0, z], [0, 0, 1], [0, 1, 0], 0.5);
  }
  for (const x of [-15, 15]) kit.both("lineLampRed").lamp([x, 67.6, z], 0.45);
  for (const x of [-15, 15]) kit.solid([x, -5, z], [x, 67, z], 7, 27);
  kit.solid([-11.5, 63, z], [11.5, 63, z], 26, 8);
}

/** Four tracks on their ballast, the poles of the wire over them, a walk at each side. */
function railway(kit: Kit): void {
  const ends: P2 = [north - 14, south + 14];
  slab(kit, "steelRed", deck, ends, 27, 2);
  kit.near("roof").road(deck.path(...ends, 30, 0, 0.03), 19);
  kit.far("roof").road(deck.path(...ends, 180, 0, 0.03), 19);
  for (const x of [-6.9, -2.3, 2.3, 6.9])
    for (const rail of [-0.75, 0.75])
      kit.near("lineDark").line(deck.path(...ends, 30, x + rail, 0.2), 0.09);
  for (const x of [-13.3, 13.3]) {
    kit.near("lineRed").line(deck.path(...ends, 14, x, 1.2), 0.1);
    deck.path(north + 16, south - 16, 26, x).forEach(([, y, z], i) => {
      kit.near("lineLampWarm").lamp([x, y + 1.5, z], 0.18, rank(i, 26));
    });
  }
  for (const [, y, z] of deck.path(north + 32, south - 32, 38))
    kit.near("lineDark").line(
      [
        [-9.6, y, z],
        [-9.6, y + 8, z],
        [9.6, y + 8, z],
        [9.6, y, z],
      ],
      0.16,
    );
}
