/**
 * Queensboro Bridge, 1909: a cantilever truss without a hung span over the river and Roosevelt Island. Spans of 143, 360, 191, 300 and
 * 139 m; four towers on stone piers, their finials 107 m over the water; two decks.
 */
import { deckOf, solidDeck } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { arch, type P2, rect, type V3 } from "./kit/shape";
import { type Curve, lampRow, laterals, panels, slab, touchAlong, web } from "./span-parts";
import { roadway } from "./steel-bridge";

const deck = deckOf("queensboro");
const s = deck.stations;
/** Half the width between the two trusses. */
const X = 9.6;
/** The two ends and the four piers. */
const nodes = [s[0]!, s[1]!, s[3]!, s[4]!, s[6]!, s[7]!];
const piersAt = nodes.slice(1, 5);
/** Height of the top chord over the lower roadway: at each node, and at the middle between it and the next. */
const PEAK = [13, 50, 50, 50, 50, 13];
const DIP = [0, 16, 29, 18, 0];
const UPPER = 8.2;

/** The top chord: from each tower it falls steeply and then ever flatter. */
const top: Curve = (z) => {
  let i = 0;
  while (i < nodes.length - 2 && z > nodes[i + 1]!) i++;
  const t = Math.min(1, Math.max(0, (z - nodes[i]!) / (nodes[i + 1]! - nodes[i]!)));
  let over: number;
  if (i === 0 || i === 4) {
    const u = i === 0 ? t : 1 - t;
    over = PEAK[0]! + (PEAK[1]! - PEAK[0]!) * u ** 2.3;
  } else over = DIP[i]! + (PEAK[1]! - DIP[i]!) * Math.abs(2 * t - 1) ** 2.1;
  return deck.y(z) + over;
};
/** The lower chord runs under the lower deck and deepens over the piers. */
const bottom: Curve = (z) => {
  const near = Math.max(0, ...piersAt.map((p) => 1 - Math.abs(z - p) / 45));
  return deck.y(z) - 2.6 - 4 * near ** 2;
};

export const queensboro: Model = {
  id: "queensboro",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 2000,
  build(kit) {
    const zs: number[] = [];
    for (let i = 1; i < nodes.length; i++) {
      const long = nodes[i]! - nodes[i - 1]!;
      const n = 2 * Math.round(long / 32);
      zs.push(...panels(nodes[i - 1]!, nodes[i]!, n).slice(i > 1 ? 1 : 0));
    }
    const lean = (z: number): number => (top(z + 1) > top(z - 1) ? 1 : -1);
    for (const x of [-X, X]) {
      web(kit, "lineBrown", {
        x,
        stations: zs,
        low: bottom,
        high: top,
        chord: 0.75,
        member: 0.42,
        lean,
      });
      // The deep parts are halved: a tie at mid height and the other diagonal.
      for (let i = 1; i < zs.length; i++) {
        const [a, b] = [zs[i - 1]!, zs[i]!];
        const low = (z: number): number => deck.y(z) + UPPER + 1;
        if (top(a) - low(a) < 16 && top(b) - low(b) < 16) continue;
        const mid = (z: number): number => (top(z) + low(z)) / 2;
        kit.near("lineBrown").line(
          [
            [x, mid(a), a],
            [x, mid(b), b],
          ],
          0.25,
        );
        kit.near("lineBrown").line(
          lean(a) > 0
            ? [
                [x, mid(a), a],
                [x, low(b), b],
              ]
            : [
                [x, low(a), a],
                [x, mid(b), b],
              ],
          0.22,
        );
      }
    }
    // Overhead bracing, high enough over the upper deck.
    laterals(
      kit,
      "lineBrown",
      X,
      zs.filter((z) => top(z) - deck.y(z) > UPPER + 7),
      top,
      0.28,
    );
    lampRow(kit, [-X, X], [s[0]!, s[7]!], (z) => top(z) + 0.9, 10, "lineLamp", 0.12);
    piersAt.forEach((z) => {
      tower(kit, z);
      pier(kit, z);
    });
    for (const [i, z] of [s[0]!, s[7]!].entries()) end(kit, z, i === 0 ? 1 : -1);
    decks(kit);

    solidDeck(kit, deck, [s[0]!, s[7]!], 31, 4, 10, 200);
    // The lattice as one touches it: along the top chords, and full beside the towers.
    for (let i = 1; i < nodes.length; i++) {
      const [a, b] = [nodes[i - 1]!, nodes[i]!];
      touchAlong(kit, 0, panels(a, b, 4), (z) => top(z) - 2, 2 * X + 1.5, 5);
    }
    for (const z of piersAt)
      for (const dz of [-22, 22]) {
        const y = (deck.y(z) + UPPER + top(z + dz)) / 2;
        kit.solid([0, y, z + dz - 16], [0, y, z + dz + 16], 2 * X + 1, 22);
      }
  },
};

/** Two posts from the pier up, tied by portals, each with its pointed finial. */
function tower(kit: Kit, z: number): void {
  const road = deck.y(z);
  const head = road + 52;
  const tip = 107;
  for (const x of [-X, X]) {
    kit.both("steelBrown").walls(rect(x, z, 3, 4.6), {
      from: road - 7,
      to: head,
      into: rect(x, z, 2.1, 2.6),
    });
    // Capital, onion and spire.
    kit.near("steelBrown").walls(rect(x, z, 3.6, 4), { from: head, to: head + 1.2, bottom: true });
    const rise = tip - head - 1.2;
    const at: V3 = [x, head + 1.2, z];
    kit.near("steelBrown").lathe(
      at,
      [
        [0, 1.5],
        [1, 0.8],
        [2.4, 1.5],
        [3.8, 1.5],
        [5.2, 0.55],
        [6.2, 0.9],
        [7, 0.4],
        [rise * 0.8, 0.22],
        [rise * 0.83, 0.55],
        [rise * 0.87, 0.18],
        [rise, 0.02],
      ],
      8,
    );
    kit.far("steelBrown").lathe(
      at,
      [
        [0, 1.5],
        [4, 1.5],
        [rise, 0.1],
      ],
      4,
    );
    for (const dx of [-1.3, 1.3])
      for (const dz of [-1.6, 1.6])
        kit.near("steelBrown").lathe(
          [x + dx, head + 1.2, z + dz],
          [
            [0, 0.35],
            [1.6, 0.35],
            [3.4, 0.02],
          ],
          4,
        );
    kit.both("lineLampRed").lamp([x, tip + 0.3, z], 0.4);
    kit.solid([x, road - 7, z], [x, head + 4, z], 3, 4.6);
    kit.solid([x, head + 4, z], [x, tip, z], 1.2);
  }
  // Portals: a round arch under a straight head, one over the upper deck and one at the top.
  for (const [from, high, spring, crown] of [
    [road + UPPER + 6, 6, 0.5, 4],
    [head - 9, 7.5, 0.5, 5],
  ] as const) {
    const half = X - 1;
    const drawing = (steps: number): P2[] => [
      [-half, from],
      ...arch(0, from, 2 * half - 2, from + spring, from + crown, steps).toReversed(),
      [half, from],
      [half, from + high],
      [-half, from + high],
    ];
    kit
      .near("steelBrown")
      .plate(drawing(8), [], [0, 0, z], [1, 0, 0], [0, 1, 0], 1.2)
      .box([0, from + high + 0.3, z], [2 * half, 0.6, 1.8]);
    kit.far("steelBrown").box([0, from + high - 1, z], [2 * half, 2, 1.2]);
  }
  kit.near("lineBrown").line(
    [
      [-X, road + UPPER + 12.6, z],
      [X, head - 9, z],
    ],
    0.35,
  );
  kit.near("lineBrown").line(
    [
      [X, road + UPPER + 12.6, z],
      [-X, head - 9, z],
    ],
    0.35,
  );
}

/** A pier of granite: two shafts joined by an arch, on a plinth. */
function pier(kit: Kit, z: number): void {
  const head = bottom(z) - 0.8;
  const stone = kit.both("graniteGrey");
  stone.walls(rect(0, z, 33, 17), { from: -7, to: 5, into: rect(0, z, 32, 16) });
  stone.walls(rect(0, z, 34, 18), { from: 5, to: 6.2, bottom: true });
  const drawing = (steps: number): [P2[], P2[]] => [
    [
      [-14.5, 6.2],
      [14.5, 6.2],
      [13.2, head - 3],
      [-13.2, head - 3],
    ],
    arch(0, 7.4, 11, head - 14, head - 7, steps),
  ];
  for (const [shape, steps] of [
    [kit.near("graniteGrey"), 8],
    [kit.far("graniteGrey"), 2],
  ] as const) {
    const [outline, hole] = drawing(steps);
    shape.plate(outline, [hole], [0, 0, z], [1, 0, 0], [0, 1, 0], 11.4);
  }
  for (const [y0, y1, w, d] of [
    [head - 3, head - 1.8, 28.4, 13.6],
    [head - 1.8, head, 26.8, 12.4],
  ] as const)
    stone.walls(rect(0, z, w, d), { from: y0, to: y1, bottom: true });
  for (const x of [-11, 11])
    for (const side of [-1, 1])
      kit.near("limestone").walls(rect(x, z + side * 5.9, 3.4, 1), {
        from: 6.2,
        to: head - 3,
        into: rect(x * 0.93, z + side * 5.8, 2.8, 0.9),
      });
  kit.solid([0, -7, z], [0, head, z], 30, 13);
}

/** Where the anchor arms come down: a plain stone pier. */
function end(kit: Kit, z: number, inward: number): void {
  const head = bottom(z) - 0.8;
  const at = z + inward * 3;
  kit.both("graniteGrey").walls(rect(0, at, 31, 9), { from: -5, to: head - 2 });
  kit.both("limestone").walls(rect(0, at, 32.4, 10), { from: head - 2, to: head, bottom: true });
  kit.solid([0, -5, at], [0, head, at], 31, 9);
}

/** Lower deck with its outer roadways on brackets, upper deck between the trusses. */
function decks(kit: Kit): void {
  const ends: P2 = [s[0]!, s[7]!];
  roadway(kit, deck, ends, 0, 16.6, 4);
  for (const x of [-13, 13]) roadway(kit, deck, ends, x, 4.6, 2);
  slab(kit, "steelBrown", deck, ends, 17.6, 0.6);
  for (const x of [-13, 13]) slab(kit, "steelBrown", deck, ends, 5.2, 0.6, 0, x, false);
  for (const x of [-15.6, -X, X, 15.6])
    slab(kit, "steelBrown", deck, ends, 0.4, 1.3, 0.62, x, false);
  for (const [, y, z] of deck.path(...ends, 11))
    kit.near("steelBrown").box([0, y - 1.6, z], [31, 0.7, 0.5]);
  for (const x of [-4.4, 4.4]) roadway(kit, deck, ends, x, 8, 2, -UPPER);
  slab(kit, "steelBrown", deck, ends, 17.6, 0.7, -UPPER);
  for (const x of [-15.4, 15.4, -8.7, 8.7])
    kit
      .near("lineBrown")
      .line(deck.path(...ends, 14, x, Math.abs(x) > 10 ? 1.2 : UPPER + 1.2), 0.1);
}
