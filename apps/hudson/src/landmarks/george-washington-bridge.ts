/**
 * George Washington Bridge, 1931 (lower deck 1962): the bare steel towers 184 m high, each leg a cage of columns laced with crosses,
 * a great round arch under the top and another under the decks; four cables, two roadways one above the other. By night the towers
 * are lit from inside.
 */
import { cables, type Cables, deckOf, truss } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { anchorage, beacon, braces, necklace, roadway, taper, touch } from "./steel-bridge";

const deck = deckOf("george-washington-bridge");
const [west, tower0, , tower1, east] = deck.stations as [number, number, number, number, number];
const TOP = 181;
const LOWER = 9;
const CABLES: Cables = {
  towers: [tower0, tower1],
  ends: [west, east],
  top: TOP + 0.8,
  low: deck.y(0) + 4,
  foot: [deck.y(west) + 1, deck.y(east) + 1],
  x: [-17.6, -14.8, 14.8, 17.6],
  radius: 0.46,
  gap: 18,
  reach: 0.8,
  hanger: 0.09,
  stuff: "lineGrey",
  sag: 8,
  touch: false,
};
/** A leg's inner and outer face and half its depth along the bridge, all narrowing upwards. */
const inside = (y: number): number => 13.4 + (0.6 * y) / TOP;
const outside = (y: number): number => 29.5 - (7 * y) / TOP;
const half = (y: number): number => 13 - (5.5 * y) / TOP;

export const georgeWashingtonBridge: Model = {
  id: "george-washington-bridge",
  marks: [deck.mark],
  at: deck.at,
  bearing: deck.bearing,
  far: 1700,
  build(kit) {
    cables(kit, deck, CABLES);
    necklace(kit, CABLES, 16);
    for (const z of [tower0, tower1]) tower(kit, z);
    decks(kit);
    anchorage(kit, deck, "concrete", west, -1, [46, 50, 27]);
    anchorage(kit, deck, "concrete", east, 1, [46, 60, 27]);
    touch(kit, deck, CABLES, [-16.2, 16.2], [36, LOWER + 1, 1.5], 3.5);
  },
};

/** One column of a leg: `across` 0 at its inner face and 1 at its outer, `along` -1 or 1 or 0. */
const column =
  (z: number, side: number, across: number, along: number) =>
  (y: number): V3 => [
    side * (inside(y) + (outside(y) - inside(y)) * across),
    y,
    z + along * half(y),
  ];

function tower(kit: Kit, z: number): void {
  const road = deck.y(z);
  const stone = kit.both("concrete");
  for (const side of [-1, 1]) {
    stone.walls(rect(side * 22, z, 22, 31), { from: -8, to: 5 });
    stone.walls(rect(side * 22, z, 20, 29), { from: 5, to: 7, bottom: true });
    for (const across of [0, 0.5, 1])
      for (const along of [-1, 1]) {
        const post = column(z, side, across, along);
        const thick = across === 0.5 ? 1.5 : 2.3;
        const [a, b] = [post(6), post(TOP - 3)];
        taper(
          kit.near("floodSteel"),
          [a[0], a[2], thick, thick],
          [b[0], b[2], thick * 0.8, thick * 0.8],
          6,
          TOP - 3,
        );
        if (across !== 0.5) kit.far("floodSteel").bar(a, b, 2.3);
      }
    // Crosses on all faces of the leg, two bays to the broad ones.
    for (const along of [-1, 1])
      for (const across of [0, 0.5])
        braces(
          kit.near("lineFloodSteel"),
          column(z, side, across, along),
          column(z, side, across + 0.5, along),
          [7, TOP - 3],
          14,
          0.38,
        );
    for (const across of [0, 1])
      braces(
        kit.near("lineFloodSteel"),
        column(z, side, across, -1),
        column(z, side, across, 1),
        [7, TOP - 3],
        14,
        0.38,
      );
    braces(
      kit.far("lineFloodSteel"),
      column(z, side, 0, 0),
      column(z, side, 1, 0),
      [7, TOP - 3],
      5,
      0.7,
      false,
    );
    // Lamps inside the cage.
    for (let y = 20; y < TOP - 10; y += 26) {
      const at = column(z, side, 0.5, 0)(y);
      kit.near("lineLamp").lamp(at, 0.3);
    }
    beacon(kit, [side * 16.2, TOP + 6, z]);
    kit.solid([side * 22, -5, z], [side * 20.5, 90, z], 16, 22);
    kit.solid([side * 20.5, 90, z], [side * 18.5, TOP, z], 11, 17);
    // Saddles.
    for (const x of [14.8, 17.6])
      taper(kit.near("steelDark"), [side * x, z, 2, 7], [side * x, z, 1.4, 3.4], TOP, TOP + 2.2);
  }
  arches(kit, z, [140, 166], [TOP - 9, TOP - 3]);
  arches(kit, z, [20, 49], [road - LOWER - 7, road - LOWER - 2]);
  // Far away each arch is one band.
  for (const [spring, crown] of [
    [140, 166],
    [20, 49],
  ] as const) {
    const band = Array.from({ length: 6 }, (_, i): V3 => {
      const a = (i / 5) * Math.PI;
      return [-Math.cos(a) * inside(spring), spring + 2 + Math.sin(a) * (crown - spring), z];
    });
    kit.far("floodSteel").bars(band, 2, 4);
  }
  // Platforms: under the decks and on top.
  for (const y of [road - LOWER - 1.8, TOP - 3, TOP - 0.8]) {
    const out = outside(y);
    const deep = 2 * half(y) + (y > 100 ? 2.4 : 0);
    if (y > 100)
      kit.both("floodSteel").walls(rect(0, z, 2 * out + 2.4, deep), {
        from: y,
        to: y + 1,
        bottom: true,
      });
    else
      for (const dz of [-half(y), half(y)])
        kit.both("floodSteel").box([0, y, z + dz], [2 * out, 1.6, 2]);
  }
  kit.solid([-14, TOP - 6, z], [14, TOP - 6, z], 15, 13);
}

/** A round arch between the legs, a ring of two chords laced together, with posts up to the girder over it; on both faces. */
function arches(kit: Kit, z: number, [spring, crown]: P2, [girder, roof]: P2): void {
  const n = 14;
  for (const along of [-1, 1]) {
    const dz = z + along * (half(crown) - 0.3);
    const at = (i: number, grow: number): V3 => {
      const a = (i / n) * Math.PI;
      const span = inside(spring) + 0.4;
      return [-Math.cos(a) * span, spring + Math.sin(a) * (crown - spring) + grow, dz];
    };
    const ring = (grow: number): V3[] => Array.from({ length: n + 1 }, (_, i) => at(i, grow));
    for (const grow of [0, 4.5]) kit.near("floodSteel").bars(ring(grow), 1.2, 1.2);
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(i, 0), at(i, 4.5)];
      kit.near("lineFloodSteel").line([a, b, at(i + 1, 0), at(i + 1, 4.5)], 0.3);
      if (i > 0 && b[1] < girder - 1) {
        kit.near("lineFloodSteel").line([b, [b[0], girder, dz]], 0.4);
        const next = at(i + 1, 4.5);
        kit.near("lineFloodSteel").line([b, [next[0], girder, dz]], 0.25);
      }
    }
    for (const y of [girder, roof])
      kit.near("floodSteel").bar([-inside(y), y, dz], [inside(y), y, dz], 1.2, 1.2);
    for (let i = 0; i < 8; i++) {
      const x = -inside(girder) + (i * inside(girder)) / 4;
      const next = x + inside(girder) / 4;
      kit.near("lineFloodSteel").line(
        [
          [x, girder, dz],
          [next, roof, dz],
        ],
        0.3,
      );
    }
  }
}

function decks(kit: Kit): void {
  const ends: P2 = [west, east];
  for (const x of [-6.8, 6.8]) roadway(kit, deck, ends, x, 13, 4);
  for (const x of [-6.2, 6.2]) roadway(kit, deck, ends, x, 11.5, 3, LOWER);
  for (const [, y, z] of deck.path(west, east, 36))
    for (const x of [-13.6, 13.6]) kit.near("lineLampWarm").lamp([x, y + 4, z], 0.2);
  // Walks outside the cables.
  for (const x of [-16.2, 16.2])
    kit.near("asphalt").bars(deck.path(west, east, 30, x, -0.2), 3.2, 0.3);
  for (const drop of [0.55, LOWER + 0.55])
    kit.near("steelGrey").bars(deck.path(west, east, 30, 0, -drop), 27, 0.5);
  kit.far("steelGrey").bars(deck.path(west, east, 180, 0, -LOWER - 0.9), 32, 0.8);
  for (const [, y, z] of deck.path(west, east, 18)) {
    kit.near("steelGrey").box([0, y - 1.3, z], [35, 1, 0.5]);
    kit.near("steelGrey").box([0, y - LOWER - 1.3, z], [33, 1, 0.5]);
  }
  for (const x of [-16.2, 16.2]) {
    truss(kit, "lineGrey", (z): V3 => [x, deck.y(z) - LOWER - 0.8, z], ends, {
      up: LOWER,
      panel: 9,
      bar: 0.25,
      chord: 0.6,
      crossed: false,
      far: false,
    });
    for (const y of [-0.8, -LOWER - 0.8])
      kit.far("steelGrey").bars(deck.path(west, east, 260, x, y), 0.8, 1.2);
  }
}
