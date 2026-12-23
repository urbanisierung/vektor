/**
 * Verrazzano-Narrows Bridge, 1964: two towers 211 m high of smooth pale steel, each two slab legs joined by an arched strut at the
 * top and one under the decks; two decks in a deep stiffening truss, four great cables, a string of lamps along them by night.
 */
import { cables, type Cables, deckOf, truss } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { anchorage, beacon, necklace, portal, roadway, taper, touch } from "./steel-bridge";

const deck = deckOf("verrazzano");
const [north, tower0, , tower1, south] = deck.stations as [number, number, number, number, number];
const TOP = 207;
const LOWER = 7.6;
const CABLES: Cables = {
  towers: [tower0, tower1],
  ends: [north, south],
  top: TOP + 0.6,
  low: deck.y(0) + 3.6,
  foot: deck.y(north) + 1,
  x: [-20.8, -18.4, 18.4, 20.8],
  radius: 0.46,
  gap: 15,
  reach: 0.8,
  hanger: 0.09,
  stuff: "linePale",
  sag: 10,
  touch: false,
};
/** Middle of a leg, and its width and depth at a height: it grows slender upwards. */
const X = 19.6;
const wide = (y: number): number => 8.4 - (2.2 * y) / TOP;
const deep = (y: number): number => 13.6 - (4.6 * y) / TOP;

export const verrazzanoBridge: Model = {
  id: "verrazzano",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 2000,
  build(kit) {
    cables(kit, deck, CABLES);
    necklace(kit, CABLES, 17);
    for (const z of [tower0, tower1]) tower(kit, z);
    decks(kit);
    anchorage(kit, deck, "concrete", north, -1, [52, 70, 30]);
    anchorage(kit, deck, "concrete", south, 1, [52, 70, 30]);
    // The housings where the cables go into the anchorages.
    for (const [z, out] of [
      [north, -1],
      [south, 1],
    ] as const)
      for (const x of [-X, X]) {
        const y = deck.y(z);
        taper(kit.both("concrete"), [x, z + out * 9, 9, 24], [x, z + out * 7, 8, 14], y - 3, y + 7);
      }
    touch(kit, deck, CABLES, [-19.6, 19.6], [33, LOWER + 1, 1.5], 3.5);
  },
};

function tower(kit: Kit, z: number): void {
  const road = deck.y(z);
  // The pier in the water with its rounded foot.
  const stone = kit.both("concrete");
  taper(stone, [0, z, 62, 30], [0, z, 57, 24], -8, 6);
  stone.walls(rect(0, z, 58.6, 25.6), { from: 6, to: 8, bottom: true });
  for (const x of [-X, X]) {
    taper(kit.both("steelPale"), [x, z, wide(8), deep(8)], [x, z, wide(TOP), deep(TOP)], 8, TOP);
    // A shadow line down each broad face, and the saddle's housing on top.
    for (const side of [-1, 1])
      kit.near("linePale").line(
        [
          [x, 9, z + (side * deep(9)) / 2 + side * 0.2],
          [x, TOP - 1, z + (side * deep(TOP)) / 2 + side * 0.2],
        ],
        0.25,
      );
    kit.both("steelPale").box([x, TOP + 0.5, z], [wide(TOP) + 0.8, 1.2, deep(TOP) + 0.8]);
    taper(kit.both("steelPale"), [x, z, 5, 8], [x, z, 3.6, 4.6], TOP + 1.1, TOP + 3.4);
    beacon(kit, [x, TOP + 4.2, z]);
    kit.solid([x, -5, z], [x, TOP + 3, z], 8, 11);
  }
  const inner = X - wide(TOP) / 2 + 0.5;
  for (const [spring, crown, top] of [
    [181, 194, 202],
    [road - LOWER - 21, road - LOWER - 10, road - LOWER - 4],
  ] as const) {
    portal(kit.near("steelPale"), inner - 0.3, [spring, crown, top], z, 7.6, 18);
    portal(kit.far("steelPale"), inner - 0.3, [spring, crown, top], z, 7.6, 4);
    // Ledges of the strut.
    kit.near("steelPale").box([0, top + 0.2, z], [2 * inner - 1, 0.8, 8.6]);
    kit.solid([-inner, (crown + top) / 2, z], [inner, (crown + top) / 2, z], 8, top - crown);
  }
}

function decks(kit: Kit): void {
  const ends: P2 = [north, south];
  for (const drop of [0, LOWER])
    for (const x of [-7.3, 7.3]) roadway(kit, deck, ends, x, 13, 4, drop);
  kit.near("steelPale").bars(deck.path(north, south, 30, 0, -0.45), 29, 0.5);
  kit.near("steelPale").bars(deck.path(north, south, 30, 0, -LOWER - 0.45), 29, 0.5);
  kit.far("steelPale").bars(deck.path(north, south, 160, 0, -LOWER - 0.8), 30, 0.8);
  for (const [, y, z] of deck.path(north, south, 15)) {
    kit.near("steelPale").box([0, y - 1.2, z], [31, 0.9, 0.5]);
    kit.near("steelPale").box([0, y - LOWER - 1.2, z], [31, 0.9, 0.5]);
  }
  for (const x of [-15.2, 15.2]) {
    truss(kit, "linePale", (z): V3 => [x, deck.y(z) - LOWER - 0.8, z], ends, {
      up: LOWER + 1,
      panel: 15,
      bar: 0.3,
      chord: 0.6,
      crossed: false,
      far: false,
    });
    for (const [y, high] of [
      [0, 1],
      [-LOWER - 0.8, 1.4],
    ] as const)
      kit.far("steelPale").bars(deck.path(north, south, 230, x, y), 0.8, high);
  }
}
