/**
 * The vertical lift bridges: a span that two towers pull straight up, counterweights hung in them. Triborough's over the Harlem River, 1936:
 * a span of 94 m, towers of 64 m over the water. Wittpenn over the Hackensack, 2021: a span of 99 m, its roadway 25 m up.
 */
import { type Deck, deckOf, solidDeck } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { columns, lampRow, panels, slab, web } from "./span-parts";
import { braces, roadway } from "./steel-bridge";

interface Lift {
  /** Local z of the two towers, half the width between their legs, and their tops over the water. */
  towers: readonly [number, number];
  x: number;
  top: number;
  /** Along the bridge, between a tower's legs. */
  long: number;
}

function lift(kit: Kit, deck: Deck, l: Lift): void {
  const [a, b] = l.towers;
  const half = l.long / 2;
  for (const z of l.towers) {
    const road = deck.y(z);
    for (const x of [-l.x, l.x]) {
      for (const dz of [-half, half]) {
        kit.both("steelPale").walls(rect(x, z + dz, 2.4, 2), {
          from: -5,
          to: l.top,
          into: rect(x, z + dz * 0.8, 1.8, 1.5),
        });
        kit.solid([x, -5, z + dz], [x, l.top, z + dz * 0.8], 2.4);
      }
      braces(
        kit.near("linePale"),
        (y): V3 => [x, y, z - half * (1 - (0.2 * (y + 5)) / (l.top + 5))],
        (y): V3 => [x, y, z + half * (1 - (0.2 * (y + 5)) / (l.top + 5))],
        [4, l.top - 1],
        6,
        0.3,
      );
      // Far away a plate of lattice as one diagonal cross.
      braces(
        kit.far("linePale"),
        (y): V3 => [x, y, z - half],
        (y): V3 => [x, y, z + half],
        [road, l.top],
        2,
        0.5,
      );
      kit.both("steelPale").box([x, road - 1.6, z], [3.4, 1.4, l.long + 3]);
    }
    // Across: under the roadway, high over it, and the machine house on top.
    kit.both("concrete").walls(rect(0, z, 2 * l.x + 6, l.long + 5), { from: -6, to: 3.5 });
    kit.both("steelPale").box([0, road - 3, z], [2 * l.x, 2, 3]);
    kit.both("steelPale").box([0, l.top - 9, z], [2 * l.x, 1.6, l.long * 0.8]);
    kit.both("steelPale").box([0, l.top + 0.8, z], [2 * l.x + 3, 1.6, l.long * 0.8 + 2.4]);
    kit.both("steelPale").box([0, l.top + 3.1, z], [13, 3, l.long * 0.6]);
    kit.near("roof").box([0, l.top + 4.9, z], [14, 0.6, l.long * 0.6 + 1]);
    for (const x of [-l.x, l.x]) {
      kit.near("steelDark").walls(rect(x, z, 1.2, 1), { from: l.top + 1.6, to: l.top + 4.4 });
      kit.both("lineLampRed").lamp([x, l.top + 5, z], 0.4);
    }
    kit.solid([-l.x, l.top - 2, z], [l.x, l.top - 2, z], l.long, 14);
    // The counterweight, high while the span is down.
    const weight = l.top - 17;
    kit.both("concrete").box([0, weight, z], [2 * l.x - 5, 8, 3]);
    for (const x of [-l.x + 4, -l.x + 9, l.x - 9, l.x - 4])
      kit.near("lineDark").line(
        [
          [x, weight + 4, z],
          [x, l.top + 1, z],
        ],
        0.12,
      );
  }
  // The span: a truss at each side, higher in the middle.
  const ends: P2 = [a + half + 0.6, b - half - 0.6];
  const mid = (a + b) / 2;
  const high = (z: number): number => deck.y(z) + 14 - 5 * ((2 * (z - mid)) / (b - a)) ** 2;
  for (const x of [-l.x + 2.2, l.x - 2.2]) {
    web(kit, "linePale", {
      x,
      stations: panels(...ends, 10),
      low: (z) => deck.y(z) - 1.2,
      high,
      chord: 0.55,
      member: 0.3,
      lean: (z) => (z < mid ? 1 : -1),
    });
    kit.solid([x, high(ends[0]), ends[0]], [x, high(ends[1]), ends[1]], 1.5, 4);
  }
  for (const z of panels(...ends, 5))
    kit.near("linePale").line(
      [
        [-l.x + 2.2, high(z), z],
        [l.x - 2.2, high(z), z],
      ],
      0.3,
    );
  lampRow(kit, [-l.x + 2.2, l.x - 2.2], ends, (z) => high(z) + 1, 12, "lineLampWarm", 0.18);
}

/** Roadway and its body over the whole measured deck. */
function floor(kit: Kit, deck: Deck, ends: P2, wide: number): void {
  for (const side of [-1, 1]) roadway(kit, deck, ends, side * (wide / 4), wide / 2 - 0.6, 3);
  slab(kit, "steelPale", deck, ends, wide, 1.4);
}

export function triboroughLift(): Model {
  const deck = deckOf("triborough-lift");
  const [north, south] = deck.stations as [number, number];
  return {
    id: "triborough-lift",
    marks: [deck.mark],
    at: deck.at,
    bearing: deck.bearing,
    build(kit) {
      lift(kit, deck, { towers: [north + 6, south - 6], x: 17.4, top: 64, long: 11 });
      floor(kit, deck, [north, south], 29);
      solidDeck(kit, deck, [north, south], 30, 2, 1.5);
    },
  };
}

export function wittpenn(): Model {
  const deck = deckOf("wittpenn");
  const [north, , south] = deck.stations as [number, number, number];
  return {
    id: "wittpenn",
    marks: [deck.mark],
    at: deck.at,
    bearing: deck.bearing,
    build(kit) {
      lift(kit, deck, { towers: [-56, 56], x: 19, top: 72, long: 12 });
      floor(kit, deck, [north, south], 32);
      // Approaches on girders and concrete piers.
      for (const x of [-11, 11]) slab(kit, "steelPale", deck, [north, south], 1, 3, 1.3, x);
      for (let d = 105; d < south; d += 54)
        for (const z of [-d, d])
          columns(kit, "concrete", [0, z], deck.y(z) - 4.2, [10, 3, 3], d % 108 !== 51);
      solidDeck(kit, deck, [north, south], 33, 4.5, 1.5, 90);
    },
  };
}
