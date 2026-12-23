/**
 * Williamsburg Bridge, 1903: grey steel towers of stout lattice with great X braces, stiffening trusses 12 m deep, side spans on
 * steel piers instead of hangers, the subway in the middle and roadways outside the trusses.
 */
import { cables, type Cables, deckOf, truss } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { anchorage, beacon, braces, necklace, portal, roadway, taper, touch } from "./steel-bridge";

const deck = deckOf("williamsburg-bridge");
const [north, tower0, , tower1, south] = deck.stations as [number, number, number, number, number];
const TOP = 91;
const CABLES: Cables = {
  towers: [tower0, tower1],
  ends: [north, south],
  top: TOP,
  low: deck.y(0) + 10.4,
  foot: deck.y(north) + 1,
  x: [-11.8, -9.6, 9.6, 11.8],
  radius: 0.25,
  gap: 6.1,
  sideGap: 0,
  reach: 9,
  hanger: 0.05,
  sag: 0,
  stuff: "lineGrey",
  touch: false,
};
/** A side of a tower: its two legs stand apart along the bridge at the foot and lean together. */
const X = 10.7;
const apart = (y: number): number => 9.5 - (6 * (y - 9)) / (TOP - 12);

export const williamsburgBridge: Model = {
  id: "williamsburg-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 900,
  build(kit) {
    cables(kit, deck, CABLES);
    necklace(kit, CABLES, 15);
    for (const z of [tower0, tower1]) tower(kit, z);
    decks(kit);
    piers(kit, north, tower0);
    piers(kit, south, tower1);
    anchorage(kit, deck, "granite", north, -1, [40, 50, 30]);
    anchorage(kit, deck, "granite", south, 1, [40, 50, 30]);
    touch(kit, deck, CABLES, [-10.7, 10.7], [36, 3, 9.5], 3);
  },
};

function tower(kit: Kit, z: number): void {
  const road = deck.y(z);
  for (const x of [-X, X]) {
    const stone = kit.both("granite");
    taper(stone, [x, z, 13, 27], [x, z, 11, 24], -8, 7.5);
    stone.walls(rect(x, z, 12, 25), { from: 7.5, to: 9, bottom: true });
    for (const side of [-1, 1]) {
      const foot = z + side * apart(9);
      const head = z + side * apart(TOP - 3);
      taper(kit.both("steelGrey"), [x, foot, 4.6, 4.2], [x, head, 3.8, 3], 9, TOP - 3);
      kit.solid([x, 9, foot], [x, TOP - 3, head], 4.6, 4);
    }
    // The lattice between the two legs of a side, on both of its faces.
    for (const dx of [-1.7, 1.7]) {
      const leg =
        (side: number) =>
        (y: number): V3 => [x + dx, y, z + side * apart(y)];
      braces(kit.near("lineGrey"), leg(-1), leg(1), [9, TOP - 3], 9, 0.34);
    }
    const middle =
      (side: number) =>
      (y: number): V3 => [x, y, z + side * apart(y)];
    braces(kit.far("lineGrey"), middle(-1), middle(1), [9, TOP - 3], 4, 0.7, false);
    // Saddle house.
    kit.both("steelGrey").box([x, TOP - 2, z], [5.4, 2.6, 9.6]);
    taper(kit.both("steelGrey"), [x, z, 4.6, 7], [x, z, 3, 3.4], TOP - 0.7, TOP + 1.6);
    taper(kit.near("steelGrey"), [x, z, 1.6, 1.6], [x, z, 0.5, 0.5], TOP + 1.6, TOP + 3);
    beacon(kit, [x, TOP + 3.4, z]);
  }
  // Between the sides: braced below the deck, two great crosses above, an arched strut on top.
  const side =
    (x: number) =>
    (y: number): V3 => [x, y, z];
  const inner = X - 2;
  braces(kit.both("lineGrey"), side(-inner), side(inner), [10, road - 5], 1, 0.75);
  braces(kit.both("lineGrey"), side(-inner), side(inner), [road + 14, TOP - 8], 2, 0.75);
  portal(kit.near("steelGrey"), inner + 0.4, [TOP - 9, TOP - 6, TOP - 2.6], z, 3.4);
  portal(kit.far("steelGrey"), inner + 0.4, [TOP - 9, TOP - 6, TOP - 2.6], z, 3.4, 3);
  for (const y of [road - 4.2, road + 13]) kit.both("steelGrey").box([0, y, z], [17.6, 1.5, 3]);
  kit.solid([-X, TOP - 5, z], [X, TOP - 5, z], 4, 7);
}

function decks(kit: Kit): void {
  const ends: P2 = [north, south];
  for (const x of [-15.1, 15.1]) roadway(kit, deck, ends, x, 6.8, 2);
  for (const x of [-6.6, 6.6]) roadway(kit, deck, ends, x, 4.8, 2);
  // The subway's bed and rails.
  kit.near("steelDark").bars(deck.path(north, south, 20, 0, -0.4), 7.4, 0.4);
  for (const x of [-2.7, -1.3, 1.3, 2.7])
    kit.near("lineDark").line(deck.path(north, south, 20, x, 0.15), 0.08);
  kit.far("steelDark").bars(deck.path(north, south, 150, 0, -0.6), 7.4, 0.6);
  for (const x of [-12.4, -8, 8, 12.4])
    kit.near("steelGrey").bars(deck.path(north, south, 20, x, -0.6), x > 9 || x < -9 ? 12 : 2, 0.6);
  kit.far("steelGrey").bars(deck.path(north, south, 150, 0, -1.3), 36, 0.8);
  for (const [, y, z] of deck.path(north, south, 6.1))
    kit.near("steelGrey").box([0, y - 1.3, z], [37, 0.8, 0.4]);
  // The walk and cycle way above the inner roadways.
  for (const x of [-5.4, 5.4])
    kit.near("asphalt").bars(deck.path(north, south, 20, x, 5.6), 3.2, 0.25);
  for (const x of [-X, X]) {
    truss(kit, "lineGrey", (z): V3 => [x, deck.y(z) - 2.8, z], ends, {
      up: 12,
      panel: 6.1,
      bar: 0.2,
      chord: 0.55,
      crossed: true,
      far: false,
    });
    // Far away the lattice is its chords.
    for (const y of [-2.8, 9.2]) kit.far("steelGrey").bars(deck.path(north, south, 210, x, y), 0.9);
  }
}

/** The trestles of steel that carry a side span. */
function piers(kit: Kit, from: number, to: number): void {
  const n = 5;
  for (let i = 1; i < n; i++) {
    const z = from + ((to - from) * i) / n;
    const top = deck.y(z) - 3;
    const post =
      (x: number) =>
      (y: number): V3 => [x, y, z];
    for (const x of [-X, X]) {
      kit.both("granite").box([x, 0, z], [4.4, 7, 5.4], false);
      taper(kit.near("steelGrey"), [x, z, 2, 2.8], [x, z, 1.6, 2.2], 3.5, top);
      kit.far("steelGrey").box([x, (top + 3.5) / 2, z], [1.8, top - 3.5, 2.4], false);
      kit.solid([x, -3, z], [x, top, z], 3, 3);
    }
    braces(kit.near("lineGrey"), post(-X + 0.8), post(X - 0.8), [4, top - 1], 2, 0.3);
    braces(kit.far("lineGrey"), post(-X), post(X), [4, top - 1], 1, 0.5, false);
    kit.both("steelGrey").box([0, top - 0.6, z], [25, 1.6, 2]);
  }
}
