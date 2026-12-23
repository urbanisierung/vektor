/**
 * Brooklyn Bridge, 1883. Towers of granite 84 m over the river with two pointed arches; four cables, hangers every 2.3 m and stays that fan
 * out from the towers; a wooden walk over the roadways. Sizes: Library of Congress, HAER NY-18.
 */
import { cableAt, cables, type Cables, deckOf, solidDeck, truss } from "./kit/bridge";
import type { Model } from "./kit/model";
import { arch, type P2, rank, rect, type V3 } from "./kit/shape";

const deck = deckOf("brooklyn-bridge");
const [north, tower0, , tower1, south] = deck.stations as [number, number, number, number, number];
const X = [-12.6, -3.1, 3.1, 12.6] as const;
const CABLES: Cables = {
  towers: [tower0, tower1],
  ends: [north, south],
  top: 81,
  low: 46.5,
  foot: 29,
  x: X,
  radius: 0.21,
  gap: 2.35,
  reach: 0.5,
  hanger: 0.035,
  lamps: 11,
  sag: 9,
};

export const brooklynBridge: Model = {
  id: "brooklyn-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 1500,
  build(kit) {
    cables(kit, deck, CABLES);
    const cable = cableAt(CABLES);
    for (const z of [tower0, tower1]) {
      // Stays: every 4.7 m up to 120 m from the tower.
      for (const x of X)
        for (const to of [-1, 1])
          for (let i = 1; i <= 25; i++) {
            const end = z + to * i * 4.7;
            if (cable(end) < deck.y(end) + 1.5) break;
            kit.near("line").line(
              [
                [x, deck.y(end) + 0.5, end],
                [x, 79.5, z + to * 3],
              ],
              0.035,
              rank(i, 3),
            );
          }
      tower(z);
    }

    function tower(z: number): void {
      const road = deck.y(z);
      const [near, both] = [kit.near("granite"), kit.both("granite")];
      const top = 84.3;
      // Below the roadway one block that narrows in steps; above it three shafts and pointed arches.
      both.walls(rect(0, z, 43, 18), { from: -8, to: 6 });
      both.walls(rect(0, z, 42, 17), { from: 6, to: 7, into: rect(0, z, 41.4, 16.4) });
      both.walls(rect(0, z, 41.4, 16.4), { from: 7, to: road - 2.5, into: rect(0, z, 40.6, 15.6) });
      near.walls(rect(0, z, 41.6, 16.6), { from: road - 3.4, to: road - 2.2, bottom: true });
      const drawing: P2[] = [
        [-20, road - 2.5],
        [20, road - 2.5],
        [19.6, 77],
        [-19.6, 77],
      ];
      const holes = [-9.2, 9.2].map((x) => arch(x, road - 0.4, 10.3, road + 24, road + 35.6, 7));
      near.plate(drawing, holes, [0, 0, z], [1, 0, 0], [0, 1, 0], 13.6);
      kit.far("granite").plate(
        drawing,
        [-9.2, 9.2].map((x) => arch(x, road - 0.4, 10.3, road + 24, road + 35.6, 2)),
        [0, 0, z],
        [1, 0, 0],
        [0, 1, 0],
        13.6,
      );
      // Buttresses at the shafts' faces, stepped in below the cornice.
      for (const x of [-17.4, 0, 17.4])
        for (const side of [-1, 1]) {
          const w = x === 0 ? 5.6 : 4.4;
          near.walls(rect(x, z + side * 7.4, w, 1.8), {
            from: road - 2.5,
            to: 70,
            into: rect(x, z + side * 7.2, w - 0.5, 1.4),
          });
          near.walls(rect(x, z + side * 7.1, w - 0.8, 1), { from: 70, to: 76.5 });
        }
      // Cornice in courses, the top a little narrower.
      for (const [y0, y1, grow] of [
        [76.6, 77.5, 0.5],
        [77.5, 78.6, 1.2],
        [78.6, 79.8, 1.9],
        [79.8, 81.2, 1.1],
        [81.2, top, 0.4],
      ] as const)
        both.walls(rect(0, z, 39.4 + grow * 2, 14.4 + grow * 2), {
          from: y0,
          to: y1,
          bottom: true,
        });
      // Light from below the arches.
      for (const x of [-9.2, 9.2]) kit.both("lampWarm").box([x, road + 0.4, z], [1.4, 0.3, 1.4]);
      kit.both("lampRed").box([0, top + 0.7, z], [0.8, 1.2, 0.8]);
      kit.solid([0, -5, z], [0, road, z], 42, 17);
      for (const x of [-17.2, 0, 17.2]) kit.solid([x, road, z], [x, 70, z], 6, 15);
      kit.solid([0, 73, z - 7.5], [0, 73, z + 7.5], 41, 23);
    }

    // Two roadways of three lanes, five trusses, the walk of planks over the inner pair.
    const ends: P2 = [north, south];
    for (const x of [-7.85, 7.85]) {
      kit.near("road").road(deck.path(north, south, 12, x, 0.02), 8.7, 3);
      kit.far("road").road(deck.path(north, south, 90, x, 0.02), 8.7, 3);
    }
    const slab = kit.near("steelTan");
    const beam = deck.path(north, south, 4.7, 0, -0.75);
    for (const p of beam) slab.box(p, [26, 1.1, 0.35]);
    kit.near("steelTan").bars(deck.path(north, south, 20, 0, -0.25), 25.8, 0.42);
    kit.far("steelTan").bars(deck.path(north, south, 100, 0, -0.6), 26, 1.1);
    for (const x of X)
      truss(kit, "lineTan", (z): V3 => [x, deck.y(z) - 0.6, z], ends, {
        up: Math.abs(x) > 10 ? 4.9 : 5.6,
        panel: 4.7,
        bar: 0.08,
        chord: 0.17,
        crossed: true,
        far: Math.abs(x) > 10,
      });
    kit.near("planks").bars(deck.path(north, south, 16, 0, 5.3), 5.4, 0.2);
    kit.far("planks").bars(deck.path(north, south, 150, 0, 5.3), 5.4, 0.3);
    for (const x of [-2.7, 2.7])
      kit.near("lineTan").line(deck.path(north, south, 16, x, 6.5), 0.04);
    for (const p of deck.path(north + 20, south - 20, 28))
      for (const x of [-2.6, 2.6]) {
        kit.near("lineDark").line(
          [
            [x, p[1] + 5.3, p[2]],
            [x, p[1] + 9, p[2]],
          ],
          0.06,
          28,
        );
        kit.near("lampWarm").box([x, p[1] + 9.2, p[2]], [0.4, 0.45, 0.4]);
      }

    // Anchorages.
    for (const [z, to] of [
      [north, 1],
      [south, -1],
    ] as const) {
      const y = deck.y(z);
      kit.both("granite").walls(rect(0, z - to * 18, 39, 36), {
        from: -2,
        to: y - 1.2,
        into: rect(0, z - to * 18, 37, 34),
      });
      kit
        .both("limestone")
        .walls(rect(0, z - to * 18, 38.6, 35.6), { from: y - 1.6, to: y - 0.5, bottom: true });
      kit.near("road").road(
        [
          [0, y + 0.02, z],
          [0, y + 0.02, z - to * 36],
        ],
        26,
        7,
      );
      kit.solid([0, y / 2, z], [0, y / 2, z - to * 36], 39, y);
    }
    solidDeck(kit, deck, ends, 26, 1.5, 5);
  },
};
