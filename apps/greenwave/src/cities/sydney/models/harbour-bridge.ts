/**
 * Harbour Bridge, 1932: a steel arch of 28 panels over 503 m, its deck of eight lanes, two tracks and two walks hung from it, four pylons of
 * granite at its ends that carry nothing. One drives over it between the trusses, and earlier under it along the shore.
 * Axes: -z to the north, the middle of the arch at 0. The roadway's heights are those of `deck` in packages/cities/places/sydney.json.
 */
import { type Deck, monotone, truss } from "@vektor/hudson/landmarks/bridge";
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { beacon } from "@vektor/hudson/landmarks/steel";
import type { V3 } from "@vektor/shell";
import { arch, cut, type P2, rank, rect } from "@vektor/shell/shape";
import place from "../../../../../../packages/cities/places/sydney.json";

const TABLE = place.landmarks.find((l) => l.id === 1)!.deck as [number, number, number][];
/** Middles of the two pairs of pylons, as the map has them. */
const [SOUTH, NORTH] = [
  [24, -829],
  [286, -1330],
] as const;
const AT: V3 = [(SOUTH[0] + NORTH[0]) / 2, 0, (SOUTH[1] + NORTH[1]) / 2];
const LONG = Math.hypot(SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]);
/** Unit, to the south. */
const [TX, TZ] = [(SOUTH[0] - NORTH[0]) / LONG, (SOUTH[1] - NORTH[1]) / LONG];
const points = TABLE.map(([x, z, y]) => [(x - AT[0]) * TX + (z - AT[2]) * TZ, y] as const).toSorted(
  (a, b) => a[0] - b[0],
);
export const height = monotone(
  points.map((p) => p[0]),
  points.map((p) => p[1]),
);
const [FROM, TO] = [points[0]![0], points.at(-1)![0]];
const deck: Deck = {
  mark: 1,
  at: AT,
  bearing: (Math.atan2(-TX, TZ) * 180) / Math.PI,
  stations: [FROM, 0, TO],
  y: height,
  path(from, to, step, x = 0, lift = 0) {
    const n = Math.max(1, Math.round(Math.abs(to - from) / step));
    return Array.from({ length: n + 1 }, (_, i): V3 => {
      const z = from + ((to - from) * i) / n;
      return [x, height(z) + lift, z];
    });
  },
};

/** The hinges, the trusses, the pylons, the edge of the deck. */
const HINGE = 251.5;
const X = 15;
export const PYLON = LONG / 2;
const PYLON_X = 20.4;
const EDGE = 24.4;
const PANELS = 28;
const each = (2 * HINGE) / PANELS;
const zOf = (i: number): number => -HINGE + i * each;
const share = (z: number): number => Math.min(1, Math.abs(z) / HINGE);
/** Lower and upper chord. The upper one turns up again at its ends, as if it leaned on the pylons. */
const low = (z: number): number => 14.5 + 99 * (1 - share(z) ** 2);
const high = (z: number): number =>
  134 - 67 * share(z) ** 2 + 7 * Math.max(0, (share(z) - 0.72) / 0.28) ** 2;

function steelArch(kit: Kit): void {
  const steel = kit.near("floodSteel");
  const lit = kit.near("floodSteelBright");
  const dark = kit.near("steelGrey");
  for (const x of [-X, X]) {
    const chord = (y: (z: number) => number, step = 1): V3[] =>
      Array.from({ length: PANELS / step + 1 }, (_, i): V3 => [x, y(zOf(i * step)), zOf(i * step)]);
    // Box chords of riveted plates: the web dark, flanges that catch the floodlights.
    for (const y of [low, high]) {
      steel.bars(chord(y), 1.25, 1.7);
      lit.bars(
        chord((z) => y(z) - 0.95),
        1.6,
        0.16,
      );
      lit.bars(
        chord((z) => y(z) + 0.95),
        1.6,
        0.16,
      );
      kit.far("floodSteel").bars(chord(y, 2), 1.7, 2.4);
    }
    for (let i = 0; i <= PANELS; i++) {
      const z = zOf(i);
      const [a, b]: [V3, V3] = [
        [x, low(z), z],
        [x, high(z), z],
      ];
      steel.bar(a, b, 1, 1.15);
      // Lattice between the two halves of a post.
      for (const s of [-1, 1]) lit.bar([x + s * 0.62, a[1], z], [x + s * 0.62, b[1], z], 0.1, 0.5);
      if (i % 2 === 0) kit.far("floodSteel").bar(a, b, 1.1, 1.3);
      // Diagonals fall towards the middle.
      if (i < PANELS) {
        const out = i < PANELS / 2;
        const [p, q] = out ? [i, i + 1] : [i + 1, i];
        const c: V3 = [x, high(zOf(p)), zOf(p)];
        const d: V3 = [x, low(zOf(q)), zOf(q)];
        steel.bar(c, d, 0.85, 1);
        kit.near("lineFloodSteel").line(
          [c, d].map(([u, v, w]) => [u + 0.5 * Math.sign(x), v, w]),
          0.12,
        );
        if (i % 2 === 0) kit.far("floodSteel").bar(c, d, 1, 1.1);
      }
      // Gusset plates.
      for (const y of [a[1], b[1]]) dark.box([x, y, z], [1.5, 3.4, 3.4]);
      // From the arch down to the deck, or up from it to the deck outside of the crossing.
      const road = z < FROM || z > TO ? 0 : height(z);
      if (low(z) > road + 2)
        for (const s of [-0.4, 0.4])
          kit.near("lineFloodSteel").line(
            [
              [x + s, low(z), z],
              [x + s, road - 1, z],
            ],
            0.17,
            rank(i, each),
          );
    }
    // The hinge: a great shoe on its bearing.
    for (const s of [-1, 1]) {
      kit.near("steelDark").box([x, low(HINGE) - 1.5, s * (HINGE + 1)], [4, 4.6, 5]);
      kit.both("granite").walls(rect(x, s * (HINGE + 7), 11, 13), { from: -3, to: low(HINGE) - 2 });
    }
  }
  // Bracing across, where it clears the traffic: in the plane of both chords.
  for (let i = 0; i <= PANELS; i++) {
    const z = zOf(i);
    for (const [y, thick] of [
      [low, 0.9],
      [high, 0.8],
    ] as const) {
      if (y(z) < height(z) + 9 && y(z) > height(z) - 6) continue;
      steel.bar([-X, y(z), z], [X, y(z), z], thick, thick * 1.5);
      kit.far("floodSteel").bar([-X, y(z), z], [X, y(z), z], 1, 1.4);
      const next = zOf(i + 1);
      if (i === PANELS || (y(next) < height(next) + 9 && y(next) > height(next) - 6)) continue;
      dark.bar([-X, y(z), z], [X, y(next), next], 0.55, 0.6);
      dark.bar([X, y(z), z], [-X, y(next), next], 0.55, 0.6);
    }
    // A cross frame in the plane of each post.
    const foot = Math.max(low(z), height(z) + 10);
    if (high(z) - foot > 8) {
      dark.bar([-X, foot, z], [X, high(z), z], 0.45, 0.5);
      dark.bar([X, foot, z], [-X, high(z), z], 0.45, 0.5);
    }
  }
  // The walk up over the arch with its rail, the lamps along it, two flags and the red light on the top.
  for (const x of [-X, X]) {
    const walk = Array.from({ length: 57 }, (_, i): V3 => {
      const z = -HINGE + (i * HINGE) / 28;
      return [x, high(z) + 2.1, z];
    });
    kit.near("lineFloodSteel").line(walk, 0.05);
    walk.forEach((p, i) => {
      if (i % 2) return;
      kit.near("lineLampWarm").lamp(p, 0.17, rank(i / 2, 18) / 3);
      if (i % 8 === 0) kit.far("lineLampWarm").lamp(p, 0.3);
    });
    const top = high(0) + 1;
    kit.near("lineWhite").line(
      [
        [x, top, 3],
        [x, top + 15, 3],
      ],
      0.13,
    );
    // Cloth in the wind: waves, the same from both sides.
    const cloth = Array.from({ length: 9 }, (_, i): V3[] => {
      const s = i / 8;
      const [px, pz] = [x + s * 9, 3 + Math.sin(s * 7 + x) * 0.6 * s];
      return [
        [px, top + 14.6 - s * 0.5, pz],
        [px, top + 10 - s * 0.8, pz],
      ];
    });
    kit.near("seatBlue").grid(cloth).grid(cloth.toReversed());
    kit.near("lampWhite").box([x + 2, top + 12.8, 3.3], [1.2, 1.2, 0.5]);
  }
  beacon(kit, [0, high(0) + 5, 0]);
  kit.near("steelDark").box([0, high(0) + 2.6, 0], [1.4, 4, 1.4]);
  kit.near("steelDark").box([0, high(0) + 0.8, 0], [2 * X, 0.5, 2]);
}

function roadway(kit: Kit): void {
  const [from, to] = [FROM, TO];
  kit.near("road").road(deck.path(from, to, 14, 0, -0.05), 26.5, 7);
  kit.far("road").road(deck.path(from, to, 90, 0, -0.05), 26.5, 7);
  // Under it the slab, beams from edge to edge at every hanger, stringers along.
  kit.near("steelGrey").bars(deck.path(from, to, 36, 0, -0.5), 2 * EDGE, 0.8);
  kit.far("steelGrey").bars(deck.path(from, to, 120, 0, -1.4), 2 * EDGE, 2.4);
  for (let i = -1; i <= PANELS + 6; i++) {
    const z = zOf(i);
    if (z < from || z > to) continue;
    kit.near("floodSteel").box([0, height(z) - 2.2, z], [2 * EDGE, 2.8, 0.7]);
  }
  for (const x of [-21, -11, -5.5, 0, 5.5, 11, 21])
    kit.near("steelGrey").bars(deck.path(from, to, 36, x, -1.5), 0.4, 1.3);
  for (const side of [-1, 1]) {
    // Kerb and rail between the road and what lies outside the trusses.
    kit.near("concrete").bars(deck.path(from, to, 18, side * 13.5, 0.2), 0.5, 0.7);
    for (const lift of [0.75, 1.1])
      kit.near("lineGrey").line(deck.path(from, to, 18, side * 13.5, lift), 0.05);
    // The outer walk and its high fence.
    kit.near("concrete").bars(deck.path(from, to, 18, side * 23, 0.12), 2.6, 0.3);
    for (const [lift, r] of [
      [1.2, 0.05],
      [2.9, 0.06],
    ] as const)
      kit.near("lineGrey").line(deck.path(from, to, 18, side * EDGE, lift), r);
    deck.path(from, to, 3).forEach(([, y, z], i) =>
      kit.near("lineGrey").line(
        [
          [side * EDGE, y, z],
          [side * EDGE, y + 2.9, z],
        ],
        0.04,
        rank(i, 3),
      ),
    );
    // Lamps in pairs on the posts of the walk.
    deck.path(from, to, 36).forEach(([, y, z]) => {
      kit.near("lineGrey").line(
        [
          [side * 21.8, y, z],
          [side * 21.8, y + 6.4, z],
        ],
        0.09,
      );
      kit.near("lampWarm").box([side * 21.8, y + 6.5, z], [0.5, 0.32, 0.5]);
      kit.far("lineLampWarm").lamp([side * 21.8, y + 6.5, z], 0.35);
    });
    truss(kit, "lineFloodSteel", (z): V3 => [side * (EDGE - 0.4), height(z) - 3.4, z], [from, to], {
      up: 3,
      panel: 4.5,
      bar: 0.1,
      chord: 0.22,
      far: false,
    });
  }
  // Two tracks in the west, a road more in the east.
  for (const track of [-20.2, -17])
    for (const rail of [-0.72, 0.72])
      kit.near("lineGrey").line(deck.path(from, to, 18, track + rail, 0.14), 0.06);
  kit.near("asphalt").bars(deck.path(from, to, 18, 18.6, 0), 5.6, 0.12);
  // The spans to the shore: a truss below the deck, on piers.
  for (const [a, b] of [
    [PYLON + 14, TO],
    [FROM, -PYLON - 14],
  ] as const) {
    for (const x of [-X, X])
      truss(kit, "lineFloodSteel", (z): V3 => [x, height(z) - 10, z], [a, b], {
        up: 7.6,
        panel: 7.6,
        bar: 0.24,
        chord: 0.5,
        far: false,
      });
    const n = Math.max(1, Math.round((b - a) / 52));
    for (let i = 0; i <= n; i++) {
      const z = a + ((b - a) * i) / n;
      if (Math.abs(Math.abs(z) - PYLON) < 20) continue;
      for (const x of [-X, X])
        kit.both("granite").walls(cut(x, z, 5.4, 4, 0.5), {
          from: -2,
          to: height(z) - 10.5,
          into: cut(x, z, 4.4, 3.2, 0.5),
        });
    }
  }
}

function pylon(kit: Kit, end: number, x: number): void {
  const z = end * PYLON;
  const y = height(z);
  const stone = kit.near("floodGranite");
  const plain = kit.near("granite");
  // From the deck up, four slabs that lean inwards: the wall behind, the corners in front of it in brighter light.
  const parts = [
    [y - 5, y + 19, 10.4, 25, 0.35],
    [y + 19, y + 31, 9.4, 23, 0.25],
  ] as const;
  for (const [from, to, wide, deep, lean] of parts) {
    plain.walls(rect(x, z, wide, deep), {
      from,
      to,
      into: rect(x, z, wide - lean * 2, deep - lean * 2),
    });
    kit.far("floodGranite").walls(rect(x, z, wide, deep), { from, to });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        stone.walls(rect(x + sx * (wide / 2 - 1.3), z + sz * (deep / 2 - 1.9), 3, 4.3), {
          from,
          to,
          into: rect(x + sx * (wide / 2 - 1.3 - lean), z + sz * (deep / 2 - 1.9 - lean), 3, 4.3),
        });
    // Upright bands on the long sides, courses of stone across.
    for (const sx of [-1, 1])
      for (const dz of [-3.4, 3.4])
        stone.box(
          [x + sx * (wide / 2 - lean * 0.5), (from + to) / 2, z + dz],
          [0.9, to - from, 1.7],
        );
    stone.box([x, to - 0.3, z], [wide + 0.7, 1.1, deep + 0.7]);
  }
  // Slits of light, and the door of the walk that leads through.
  for (const sx of [-1, 1])
    for (const dz of [-6.4, 0, 6.4])
      kit.near("lampWindow").box([x + sx * 5.1, y + 13, z + dz], [0.16, 6, 0.42]);
  for (const sz of [-1, 1])
    kit
      .near("black")
      .plate(
        arch(0, 0, 3.4, 3.4, 5.1, 6),
        [],
        [x, y + 0.1, z + sz * 12.55],
        [1, 0, 0],
        [0, 1, 0],
        0.12,
      );
  // The top: a cornice and three steps.
  const top = y + 31;
  for (const [i, [wide, deep, up]] of (
    [
      [10.4, 24.4, 1.4],
      [8.4, 21, 2],
      [6.4, 17, 1.8],
      [3.6, 10, 1.4],
    ] as const
  ).entries())
    kit.both(i % 2 ? "granite" : "floodGranite").walls(cut(x, z, wide, deep, 0.6), {
      from: top + [0, 1.4, 3.4, 5.2][i]!,
      to: top + [0, 1.4, 3.4, 5.2][i]! + up,
    });
  for (const sz of [-1, 1]) {
    kit.near("lampAmber").box([x, y + 0.6, z + sz * 14.2], [1.6, 0.5, 0.7]);
    kit.near("lampAmber").box([x + Math.sign(x) * 6.6, y - 4.4, z + sz * 8], [0.5, 0.4, 1.4]);
  }
}

/** The house of granite below a pair of pylons, with blind arches: the deck runs over it. */
function abutment(kit: Kit, end: number): void {
  const z = end * PYLON;
  const y = height(z) - 5;
  const [wide, deep] = [58, 26];
  kit
    .both("granite")
    .walls(rect(0, z, wide, deep), { from: -3, to: y, into: rect(0, z, wide - 4, deep - 2) });
  const panel = (long: number, n: number): P2[][] =>
    Array.from({ length: n }, (_, i) =>
      arch(-long / 2 + (long / n) * (i + 0.5), 4, (long / n) * 0.62, y * 0.55, y * 0.8, 6),
    );
  const outline = (long: number): P2[] => [
    [-long / 2, -2],
    [long / 2, -2],
    [long / 2 - 0.7, y - 0.6],
    [-long / 2 + 0.7, y - 0.6],
  ];
  for (const s of [-1, 1]) {
    kit
      .near("floodStoneDim")
      .plate(
        outline(deep),
        panel(deep, 2),
        [s * (wide / 2 - 0.2), 0, z],
        [0, 0, 1],
        [0, 1, 0],
        1.2,
      );
    kit
      .near("floodStoneDim")
      .plate(
        outline(wide),
        panel(wide, 3),
        [0, 0, z + s * (deep / 2 - 0.1)],
        [1, 0, 0],
        [0, 1, 0],
        1.2,
      );
  }
  kit.near("floodGranite").box([0, y - 0.8, z], [wide - 1.4, 1.6, deep + 0.4]);
}

export const harbourBridge: Model = {
  id: "harbour-bridge",
  marks: [1],
  at: AT,
  bearing: deck.bearing,
  far: 1500,
  build(kit) {
    steelArch(kit);
    roadway(kit);
    for (const end of [-1, 1]) {
      abutment(kit, end);
      for (const x of [-PYLON_X, PYLON_X]) pylon(kit, end, x);
    }
  },
};
