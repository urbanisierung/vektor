/**
 * Manhattan Bridge, 1909: blue steel towers of four slender legs with a globe on each, an arched portal over the road, four cables,
 * two decks with the subway on the outer sides of the lower one, stone anchorages with colonnades; at the Manhattan end the arch and
 * two wings of columns.
 */
import { cables, type Cables, deckOf, truss } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { arch, type P2, rect, type V3 } from "./kit/shape";
import { anchorage, beacon, braces, necklace, portal, roadway, taper, touch } from "./steel-bridge";

const deck = deckOf("manhattan-bridge");
const [north, tower0, , tower1, south] = deck.stations as [number, number, number, number, number];
const X = [-14.6, -6.1, 6.1, 14.6] as const;
const TOP = 97;
const LOWER = 7.3;
/** The map's ramps leave the anchorages this much lower than the deck. */
const FALL = 4;
const CABLES: Cables = {
  towers: [tower0, tower1],
  ends: [north, south],
  top: TOP + 0.3,
  low: deck.y(0) + 2.5,
  foot: deck.y(north) + 1,
  x: X,
  radius: 0.28,
  gap: 9,
  reach: 0.3,
  hanger: 0.06,
  stuff: "lineBlue",
  sag: 7,
  touch: false,
};

export const manhattanBridge: Model = {
  id: "manhattan-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 900,
  build(kit) {
    cables(kit, deck, CABLES);
    necklace(kit, CABLES, 14);
    for (const z of [tower0, tower1]) tower(kit, z);
    decks(kit);
    for (const [z, out] of [
      [north, -1],
      [south, 1],
    ] as const) {
      anchorage(kit, deck, "granite", z, out, [46, 64, 38], FALL);
      colonnade(kit, z, out);
    }
    touch(kit, deck, CABLES, [-14.6, -6.1, 6.1, 14.6], [37, LOWER + 1, 1.5], 1);
  },
};

/** The legs are broad along the bridge at the foot and narrow at the top. */
const deep = (y: number): number => 11 - (6 * (y - 9)) / (TOP - 9);

function tower(kit: Kit, z: number): void {
  const road = deck.y(z);
  const stone = kit.both("granite");
  taper(stone, [0, z, 46, 26], [0, z, 42, 21], -8, 7);
  stone.walls(rect(0, z, 43.6, 22.6), { from: 7, to: 9, bottom: true });
  for (const x of X) {
    taper(kit.both("steelBlue"), [x, z, 2.9, deep(9)], [x, z, 2.2, deep(TOP - 3)], 9, TOP - 3);
    cap(kit, x, z);
    kit.solid([x, 9, z], [x, TOP + 4, z], 2.8, 8);
  }
  for (const x of [-10.35, 10.35])
    for (const side of [-1, 1]) {
      const face = (y: number): number => z + side * (deep(y) / 2 - 0.6);
      for (const [from, to, n] of [
        [9, road - LOWER - 1, 2],
        [road + 7, 88, 4],
      ] as const) {
        const post =
          (dx: number) =>
          (y: number): V3 => [x + dx, y, face(y)];
        braces(kit.near("lineBlue"), post(-3.2), post(3.2), [from, to], n, 0.42);
        if (side > 0) continue;
        const middle =
          (dx: number) =>
          (y: number): V3 => [x + dx, y, z];
        braces(kit.far("lineBlue"), middle(-3.2), middle(3.2), [from, to], n / 2, 0.6, false);
      }
    }
  // Between the inner legs: below the deck bracing, above it the great arch under the top.
  for (const side of [-1, 1]) {
    const post =
      (x: number) =>
      (y: number): V3 => [x, y, z + side * (deep(y) / 2 - 0.6)];
    braces(kit.near("lineBlue"), post(-5.1), post(5.1), [9, road - LOWER - 1], 2, 0.42);
  }
  portal(kit.near("steelBlue"), 5.4, [78, 87, 93], z, 3.2);
  portal(kit.far("steelBlue"), 5.4, [78, 87, 93], z, 3.2, 4);
  for (const x of [-10.35, 10.35]) kit.both("steelBlue").box([x, 90.5, z], [6.6, 4.6, 2.6]);
  // Cornice over all four legs.
  kit.both("steelBlue").box([0, 93.6, z], [33, 1.3, 6]);
  kit.near("steelBlue").box([0, 88, z], [32, 0.9, 3.6]);
  for (const y of [road - LOWER - 1.2, road + 7])
    kit.both("steelBlue").box([0, y, z], [31, 1.4, 4]);
  kit.solid([-15, 91, z], [15, 91, z], 5, 7);
}

/** Saddle, pedestal and globe on a leg. */
function cap(kit: Kit, x: number, z: number): void {
  const s = kit.near("steelBlue");
  taper(s, [x, z, 2.4, 5.4], [x, z, 3.4, 6.2], TOP - 3, TOP - 1.6);
  s.box([x, TOP - 0.6, z], [3, 2, 4.6]);
  taper(s, [x, z, 2.4, 3], [x, z, 1, 1], TOP + 0.4, TOP + 2.4);
  taper(kit.far("steelBlue"), [x, z, 3, 5], [x, z, 1.4, 1.4], TOP - 3, TOP + 2.4);
  const globe = Array.from({ length: 9 }, (_, i): P2 => {
    const a = (i / 8) * Math.PI;
    return [TOP + 3.7 - Math.cos(a) * 1.35, Math.sin(a) * 1.35];
  });
  s.lathe([x, 0, z], globe, 10);
  kit.far("steelBlue").box([x, TOP + 3.7, z], [2.2, 2.2, 2.2]);
  beacon(kit, [x, TOP + 5.6, z]);
}

function decks(kit: Kit): void {
  const ends: P2 = [north, south];
  for (const x of [-10.35, 10.35]) roadway(kit, deck, ends, x, 8, 2);
  roadway(kit, deck, ends, 0, 11, 3, LOWER);
  // The subway's beds and rails, walks outside the outer trusses.
  for (const x of [-10.35, 10.35]) {
    kit.near("steelDark").bars(deck.path(north, south, 20, x, -LOWER - 0.4), 8.2, 0.3);
    for (const dx of [-2.7, -1.3, 1.3, 2.7])
      kit.near("lineGrey").line(deck.path(north, south, 20, x + dx, -LOWER), 0.07);
    kit.near("steelBlue").bars(deck.path(north, south, 20, x, -0.4), 8.4, 0.5);
    kit.far("steelBlue").bars(deck.path(north, south, 110, x, -0.5), 8.4, 0.7);
  }
  for (const x of [-16.9, 16.9]) {
    kit.near("steelDark").bars(deck.path(north, south, 20, x, -LOWER - 0.3), 3.4, 0.3);
    for (const rail of [-1.7, 1.7])
      kit.near("lineBlue").line(deck.path(north, south, 20, x + rail, -LOWER + 1.1), 0.06);
  }
  kit.far("steelDark").bars(deck.path(north, south, 150, 0, -LOWER - 0.6), 32, 0.6);
  // Far away the outer trusses are a band.
  for (const x of [-14.6, 14.6])
    kit.far("steelBlue").bars(deck.path(north, south, 150, x, -LOWER / 2), 0.3, LOWER / 3);
  for (const p of deck.path(north, south, 9)) {
    const [, y, z] = p;
    kit.near("steelBlue").box([0, y - 0.95, z], [30, 0.8, 0.4]);
    kit.near("steelBlue").box([0, y - LOWER - 1, z], [37, 0.9, 0.4]);
  }
  for (const x of X) {
    truss(kit, "lineBlue", (z): V3 => [x, deck.y(z) - LOWER - 0.8, z], ends, {
      up: LOWER,
      panel: 9,
      bar: 0.22,
      chord: 0.42,
      crossed: false,
      far: false,
    });
  }
  for (const p of deck.path(north + 20, south - 20, 36))
    for (const x of [-14, 14]) {
      kit.near("lineDark").line(
        [
          [x, p[1], p[2]],
          [x, p[1] + 5, p[2]],
        ],
        0.08,
        36,
      );
      kit.near("lineLampWarm").lamp([x, p[1] + 5.2, p[2]], 0.2);
    }
}

/** Rows of columns with their beam and balustrade along both flanks of an anchorage. */
function colonnade(kit: Kit, z: number, out: number): void {
  const y = deck.y(z);
  for (const x of [-20.5, 20.5]) {
    for (let i = 0; i < 9; i++) {
      const at: V3 = [x, y - 0.5, z + out * (17 + i * 3.8)];
      kit.near("limestone").lathe(
        at,
        [
          [0, 0.85],
          [0.6, 0.65],
          [7, 0.52],
          [7.6, 0.8],
        ],
        7,
      );
    }
    kit.far("limestone").box([x, y + 3.3, z + out * 32], [0.8, 7.6, 31]);
    const beam = kit.both("limestone");
    beam.walls(rect(x, z + out * 32.2, 2.4, 34), { from: y + 7, to: y + 8.6, bottom: true });
    beam.walls(rect(x, z + out * 32.2, 3, 34.6), { from: y + 8.6, to: y + 9.2, bottom: true });
    // Pavilions at both ends.
    for (const [d, high] of [
      [9, 12],
      [55, 12],
    ] as const) {
      beam.walls(rect(x, z + out * d, 6, 10), { from: y - 0.6, to: y + high });
      beam.walls(rect(x, z + out * d, 7, 11), { from: y + high, to: y + high + 1, bottom: true });
      kit.near("limestone").walls(rect(x, z + out * d, 5, 9), {
        from: y + high + 1,
        to: y + high + 2.6,
        into: rect(x, z + out * d, 3, 6),
      });
      kit.near("black").box([x, y + 3.5, z + out * d], [6.1, 6.4, 4.4]);
    }
  }
}

/** The arch and the colonnade stand on Canal Street, this far beyond the Manhattan anchorage. */
const PLAZA = north - 622;
const GROUND = 12.7;
const spot = (z: number): V3 => {
  const [s, c] = [
    Math.sin((-deck.bearing * Math.PI) / 180),
    Math.cos((deck.bearing * Math.PI) / 180),
  ];
  return [deck.at[0] + s * z, 0, deck.at[2] + c * z];
};

export const manhattanArch: Model = {
  id: "manhattan-bridge-arch",
  at: spot(PLAZA),
  bearing: deck.bearing,
  build(kit) {
    const G = GROUND;
    const drawing: P2[] = [
      [-16, G - 3],
      [16, G - 3],
      [16, G + 20],
      [-16, G + 20],
    ];
    const holes = (steps: number): P2[][] => [arch(0, G - 2.5, 12, G + 11, G + 17, steps)];
    kit.near("floodStone").plate(drawing, holes(8), [0, 0, 0], [1, 0, 0], [0, 1, 0], 10);
    kit.far("floodStone").plate(drawing, holes(2), [0, 0, 0], [1, 0, 0], [0, 1, 0], 10);
    const top = kit.both("floodStone");
    for (const [y0, y1, grow] of [
      [20, 21, 0.8],
      [21, 22, 1.6],
      [22, 27, 0],
      [27, 28, 0.9],
      [28, 29.5, -1.2],
    ] as const)
      top.walls(rect(0, 0, 32 + grow * 2, 10 + grow * 2), {
        from: G + y0,
        to: G + y1,
        bottom: true,
      });
    for (const x of [-12.4, -8, 8, 12.4])
      for (const z of [-5.6, 5.6])
        kit.near("floodStone").walls(rect(x, z, 2, 1.6), { from: G - 3, to: G + 19.4 });
    kit.solid([-11, G, 0], [-11, G + 29, 0], 11, 11);
    kit.solid([11, G, 0], [11, G + 29, 0], 11, 11);
    kit.solid([-6, G + 23, 0], [6, G + 23, 0], 11, 13);
    // Two short wings of columns. The real ones embrace a square where the map has streets, so they stand where it has none.
    for (const side of [-1, 1]) {
      const at = (i: number, back: number, y: number): V3 => [
        side * (17 + i * 2.5),
        G + y,
        6 + i * 1.2 + back,
      ];
      for (let i = 0; i <= 4; i++)
        for (const back of [0, 3.5])
          kit.near("floodStone").lathe(
            at(i, back, -3),
            [
              [0, 0.8],
              [3.6, 0.66],
              [12, 0.56],
              [12.6, 0.82],
            ],
            7,
          );
      kit.near("floodStone").bar(at(-0.4, 1.75, 10.6), at(4.4, 1.75, 10.6), 5.6, 2, true);
      kit.near("floodStone").bar(at(-0.5, 1.75, 12), at(4.5, 1.75, 12), 6.6, 0.8, true);
      kit.far("floodStone").bar(at(0, 1.75, 11), at(4, 1.75, 11), 5.6, 2.8, true);
      kit.far("floodStone").bar(at(0, 1.75, 5), at(4, 1.75, 5), 1.6, 10, true);
      kit.solid(at(0, 1.75, 6), at(4, 1.75, 6), 6, 13);
    }
  },
};
