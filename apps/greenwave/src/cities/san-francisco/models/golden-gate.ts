/**
 * Golden Gate Bridge, 1937: two stepped towers 227 m high, painted in red lead, with four fluted portals over the road; two cables, a
 * deck in a stiffening truss, art deco lamps, the steel arch over Fort Point between pylons of concrete. Where its towers and pylons
 * stand is measured; the roadway's heights are those of `deck` in packages/cities/places/san-francisco.json, as the course has them.
 * Axes: -z to the north, the middle of the main span at 0.
 */
import { cables, type Cables, type Deck, monotone, truss } from "@vektor/hudson/landmarks/bridge";
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { beacon, braces, necklace, taper } from "@vektor/hudson/landmarks/steel";
import type { V3 } from "@vektor/shell";
import { cut, type P2, rank, rect } from "@vektor/shell/shape";
import place from "../../../../../../packages/cities/places/san-francisco.json";
import { arcade } from "./parts";

const MARK = 1;
const TABLE = place.landmarks.find((l) => l.id === MARK)!.deck as [number, number, number][];
/** Between the towers. */
const [SOUTH, NORTH] = [
  [-5154.4, -2744.5],
  [-5272.5, -4020.3],
] as const;
const AT: V3 = [(SOUTH[0] + NORTH[0]) / 2, 0, (SOUTH[1] + NORTH[1]) / 2];
const SPAN = Math.hypot(SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]);
/** Unit, to the south. */
const [TX, TZ] = [(SOUTH[0] - NORTH[0]) / SPAN, (SOUTH[1] - NORTH[1]) / SPAN];
const local = (x: number, z: number): P2 => {
  const [dx, dz] = [x - AT[0], z - AT[2]];
  return [dx * TZ - dz * TX, dx * TX + dz * TZ];
};
const TOWER = SPAN / 2;
/** The pylons on both sides of the arch over the fort, and those at the north end. */
const [S1, S2, N1, N2] = [982, 1095, -984, -1085] as const;

const points = TABLE.map(([x, z, y]) => [...local(x, z), y] as const).toSorted(
  (a, b) => a[1] - b[1],
);
const height = monotone(
  points.map((p) => p[1]),
  points.map((p) => p[2]),
);
const middle = monotone(
  points.map((p) => p[1]),
  points.map((p) => p[0]),
);
const deck: Deck = {
  mark: MARK,
  at: AT,
  bearing: (Math.atan2(-TX, TZ) * 180) / Math.PI,
  stations: [N1, -TOWER, 0, TOWER, S1],
  y: height,
  path(from, to, step, x = 0, lift = 0) {
    const n = Math.max(1, Math.round(Math.abs(to - from) / step));
    return Array.from({ length: n + 1 }, (_, i): V3 => {
      const z = from + ((to - from) * i) / n;
      return [x, height(z) + lift, z];
    });
  },
};

const TOP = 224;
/** Middle of a cable and of a leg. */
const X = 13.72;
const ROAD = 9.45;
const CABLES: Cables = {
  towers: [-TOWER, TOWER],
  ends: [N1, S1],
  top: TOP + 2.4,
  low: height(0) + 3.4,
  foot: [height(N1) + 1.5, height(S1) + 1.5],
  x: [-X, X],
  radius: 0.47,
  gap: 15.24,
  reach: 0.4,
  hanger: 0.07,
  stuff: "lineOrangeRed",
  sag: 9,
  touch: false,
};

/** Legs, from the pier up: from, to, width, depth. Under the lamps at the road they are brightest. */
const STEPS = [
  [13, 21, 9.6, 16, "floodOrangeRedDim"],
  [21, 74, 7.6, 13.6, "floodOrangeRedDim"],
  [74, 123, 7.2, 11.6, "floodOrangeRed"],
  [123, 162, 6.4, 9.8, "floodOrangeRedMid"],
  [162, 195, 5.5, 8.4, "floodOrangeRedMid"],
  [195, TOP, 4.4, 7, "floodOrangeRedDim"],
] as const;
const DARKER = {
  floodOrangeRed: "floodOrangeRedDim",
  floodOrangeRedMid: "floodOrangeRedDim",
  floodOrangeRedDim: "steelOrangeRed",
} as const;
/** The portals: foot, top, how thick. */
const STRUTS = [
  [110, 121.5, 5.4, "floodOrangeRed"],
  [150, 160.5, 5, "floodOrangeRedMid"],
  [184, 193.5, 4.6, "floodOrangeRedMid"],
  [213.5, 222.5, 4.2, "floodOrangeRedDim"],
] as const;

function tower(kit: Kit, z: number): void {
  // The pier, a ship's bow to both sides.
  const pier = cut(0, z, 46, 26, 9);
  kit.both("concrete").walls(pier, { from: -8, to: 13 });
  for (const side of [-1, 1]) {
    const x = side * X;
    for (const [from, to, wide, deep, stuff] of STEPS) {
      kit.far(stuff).walls(rect(x, z, wide, deep), { from, to });
      // Corners cut in, two flutes down every broad face, a ledge where it steps back.
      const near = kit.near(stuff);
      near.walls(cut(x, z, wide, deep, 0.75, true), { from, to });
      // Darker than the wall, or a flat glow swallows them; seams of the plates across.
      const fold = kit.near(DARKER[stuff]);
      for (const face of [-1, 1]) {
        for (const dx of [-0.24, 0.24])
          fold.box(
            [x + dx * wide, (from + to) / 2, z + (face * (deep + 0.3)) / 2],
            [wide * 0.2, to - from - 2, 0.5],
          );
        for (const dz of [-0.3, 0, 0.3])
          fold.box(
            [x + (face * (wide + 0.3)) / 2, (from + to) / 2, z + dz * deep],
            [0.5, to - from - 2, deep * 0.15],
          );
      }
      for (let y = from + 3; y < to - 1; y += 5.6)
        fold.box([x, y, z], [wide + 0.12, 0.16, deep + 0.12]);
      near.box([x, to - 0.35, z], [wide + 0.9, 0.7, deep + 0.9]);
    }
    kit.both("floodOrangeRedDim").box([x, TOP + 1.2, z], [3.6, 2.6, 8.6]);
    beacon(kit, [x, TOP + 4.4, z]);
  }
  const inner = X - 3;
  for (const [low, high, thick, stuff] of STRUTS) {
    // Stepped brackets in both corners, as the portals have them.
    const outline: P2[] = [
      [-inner, high],
      [-inner, low - 4.2],
      [-inner + 1.5, low - 4.2],
      [-inner + 1.5, low - 2.2],
      [-inner + 3.1, low - 2.2],
      [-inner + 3.1, low - 0.9],
      [-inner + 5, low - 0.9],
      [-inner + 5, low],
    ];
    const whole = [...outline, ...outline.toReversed().map(([u, v]): P2 => [-u, v])];
    kit.near(stuff).plate(whole, [], [0, 0, z], [1, 0, 0], [0, 1, 0], thick);
    kit.far(stuff).box([0, (low + high) / 2, z], [inner * 2, high - low, thick]);
    // The fluting between them, and a sill above and below.
    for (const face of [-1, 1]) {
      const front = z + (face * thick) / 2 + face * 0.2;
      for (let i = -6; i <= 6; i++)
        kit
          .near(DARKER[stuff])
          .box(
            [i * 1.34, (low + high) / 2, front],
            [0.62, high - low - 2.6 - Math.abs(i) * 0.28, 0.5],
          );
      for (const y of [low + 0.5, high - 0.5])
        kit.near(stuff).box([0, y, front], [inner * 2 - 0.6, 0.8, 0.7]);
    }
  }
  // Under the road two great crosses between the legs.
  for (const face of [-3.4, 3.4])
    for (const [from, to] of [
      [24, 47],
      [49, 66],
    ] as const) {
      const shape = kit.near("steelOrangeRed");
      shape.bar([-X + 3, from, z + face], [X - 3, to, z + face], 1.4, 1.6);
      shape.bar([X - 3, from, z + face], [-X + 3, to, z + face], 1.4, 1.6);
      for (const y of [from, to]) shape.box([0, y, z + face], [2 * X - 6, 1.8, 1.4]);
    }
  // Floodlights at the foot, up both faces.
  for (const x of [-X, X])
    for (const face of [-1, 1])
      kit.near("lineLampWarm").lamp([x + Math.sign(x) * 5, height(z) + 1, z + face * 7.4], 0.22);
}

/** Road, walkways, railings, lamps and the truss below, from the last pylon in the south to the last in the north. */
function roadway(kit: Kit): void {
  const [from, to] = [N2 - 95, S2];
  kit.near("road").road(deck.path(from, to, 14, 0, 0), ROAD * 2, 6);
  kit.far("road").road(deck.path(from, to, 110, 0, 0), ROAD * 2, 6);
  for (const side of [-1, 1]) {
    const walk = kit.near("concrete");
    const path = deck.path(N2, S2, 16, side * 11.45, 0.05);
    walk.bars(path, 3.6, 0.42);
    // The rail beside the road and the one at the edge.
    for (const [x, high] of [
      [9.62, 0.95],
      [13.25, 1.25],
    ] as const) {
      for (const lift of [0.45, 0.72, high])
        kit
          .near("lineOrangeRed")
          .line(deck.path(N2, S2, 24, side * x, lift + 0.2), lift === high ? 0.06 : 0.03);
      deck.path(N2, S2, 4.57, side * x).forEach(([px, y, z], i) =>
        kit.near("lineOrangeRed").line(
          [
            [px, y + 0.2, z],
            [px, y + high + 0.2, z],
          ],
          0.04,
          rank(i, 4.57),
        ),
      );
    }
    // Lamps: a stepped post, a short arm, a hood with amber glass.
    deck.path(N1, S1, 45.7, side * 9.9).forEach(([x, y, z], i) => {
      if (Math.abs(Math.abs(z) - TOWER) < 12) return;
      const post = kit.near("steelOrangeRed");
      post.box([x, y + 1, z], [0.42, 1.8, 0.42]);
      kit.near("lineOrangeRed").line(
        [
          [x, y + 1.8, z],
          [x, y + 8.4, z],
          [x - side * 0.5, y + 9, z],
          [x - side * 1.7, y + 9.05, z],
        ],
        0.1,
      );
      post.box([x - side * 1.9, y + 9.05, z], [0.95, 0.22, 0.5]);
      kit.near("lampAmber").box([x - side * 1.9, y + 8.84, z], [0.74, 0.2, 0.36]);
      if (i % 2 === 0) kit.far("lineLampWarm").lamp([x - side * 1.9, y + 8.9, z], 0.3);
    });
    truss(kit, "lineOrangeRed", (z): V3 => [side * X, deck.y(z) - 7.75, z], [N2, S2], {
      up: 7.62,
      panel: 7.62,
      bar: 0.22,
      chord: 0.42,
      far: false,
    });
    for (const [lift, high] of [
      [-0.3, 0.8],
      [-7.7, 1],
    ] as const)
      kit.far("steelOrangeRed").bars(deck.path(N2, S2, 240, side * X, lift), 0.8, high);
  }
  // Floor beams, and the cross of wind bracing that one sees from below.
  const beams = deck.path(N2, S2, 15.24);
  beams.forEach(([, y, z], i) => {
    kit.near("steelOrangeRed").box([0, y - 1.3, z], [2 * X, 1.5, 0.5]);
    const next = beams[i + 1];
    if (!next) return;
    for (const s of [-1, 1])
      kit.near("lineOrangeRed").line(
        [
          [s * X, y - 7.7, z],
          [-s * X, next[1] - 7.7, next[2]],
        ],
        0.2,
        rank(i, 15.24),
      );
  });
  kit.near("steelOrangeRed").bars(deck.path(N2, S2, 40, 0, -0.42), 2 * X - 1, 0.6);
}

/** The arch of steel that carries the road over the old fort. */
function archOverFort(kit: Kit): void {
  const [a, b] = [S1 + 5, S2 - 5];
  const mid = (a + b) / 2;
  const half = (b - a) / 2;
  const crown = height(mid) - 11;
  const at = (z: number, lift: number): number =>
    crown + lift - (crown - 17) * ((z - mid) / half) ** 2;
  for (const x of [-X, X]) {
    const rib = (lift: number, n: number): V3[] =>
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const z = a + ((b - a) * i) / n;
        return [x, at(z, lift), z];
      });
    kit.near("steelOrangeRed").bars(rib(0, 14), 1.1, 1.3).bars(rib(4.4, 14), 0.9, 1);
    kit.far("steelOrangeRed").bars(rib(2.2, 8), 1, 3);
    for (let i = 0; i <= 14; i++) {
      const z = a + ((b - a) * i) / 14;
      const near = kit.near("lineOrangeRed");
      near.line(
        [
          [x, at(z, 0), z],
          [x, at(z, 4.4), z],
        ],
        0.25,
      );
      if (i < 14) {
        const next = a + ((b - a) * (i + 1)) / 14;
        near.line(
          [
            [x, at(z, i % 2 ? 0 : 4.4), z],
            [x, at(next, i % 2 ? 4.4 : 0), next],
          ],
          0.22,
        );
      }
      if (deck.y(z) - 7.7 > at(z, 4.4) + 1)
        near.line(
          [
            [x, at(z, 4.4), z],
            [x, deck.y(z) - 7.7, z],
          ],
          0.42,
        );
    }
  }
  const post =
    (x: number) =>
    (y: number): V3 => [x, y, b - 1];
  braces(kit.near("lineOrangeRed"), post(-X), post(X), [20, 52], 2, 0.3);
}

/** Pylons of concrete with stepped tops, and the houses in which the cables end. */
function pylons(kit: Kit): void {
  for (const z of [S1, S2, N1, N2])
    for (const side of [-1, 1]) {
      const x = side * 17;
      const y = height(z);
      kit.far("concrete").walls(rect(x, z, 5.8, 11), { from: -2, to: y + 2.4 });
      kit.far("floodStoneDim").walls(rect(x, z, 4.4, 8.6), { from: y + 2.4, to: y + 6 });
      const stone = kit.near("concrete");
      stone.walls(cut(x, z, 6.2, 11.5, 0.9, true), { from: -2, to: y - 9 });
      stone.walls(cut(x, z, 5.4, 10.4, 0.8, true), { from: y - 9, to: y + 2.4 });
      kit.near("floodStoneDim").walls(cut(x, z, 4.4, 8.6, 0.7, true), { from: y + 2.4, to: y + 6 });
      kit.near("floodStoneDim").walls(rect(x, z, 3, 6), { from: y + 6, to: y + 7.2 });
      for (const dz of [-2.4, 0, 2.4])
        kit.near("concrete").box([x - side * 2.8, y - 2, z + dz], [0.5, 8, 0.9]);
    }
  // The anchorage in the north stands on its hill, the one in the south follows the bend of the road.
  const north = deck.path(N2 - 4, N1 + 4, 24, 0, -20);
  kit.both("concrete").bars(north, 27, 24);
  arcade(kit, "concrete", [0, height(N1) - 22, (N1 + N2) / 2], 27.6, 92, 12);
}

/** The ramp before the bridge, in the bend beside the visitors' square: on arches of concrete. */
function ramp(kit: Kit): void {
  const end = points.at(-1)![1];
  const n = 14;
  const path = Array.from({ length: n + 1 }, (_, i): V3 => {
    const z = S2 + ((end - S2) * i) / n;
    return [middle(z), height(z), z];
  });
  const down = (by: number): V3[] => path.map(([x, y, z]) => [x, y - by, z]);
  kit.both("road").road(down(0), 22, 6);
  kit.both("concrete").bars(down(1.5), 26.4, 2);
  kit.both("concrete").bars(down(24), 24, 44);
  for (const side of [-1, 1]) {
    const edge = path.map(([x, y, z], i): V3 => {
      const [p, q] = [path[Math.max(0, i - 1)]!, path[Math.min(n, i + 1)]!];
      const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
      return [
        x + (side * 13 * (q[2] - p[2])) / long,
        y + 0.5,
        z - (side * 13 * (q[0] - p[0])) / long,
      ];
    });
    kit.near("concrete").bars(edge, 0.4, 1.2);
    edge.forEach(
      (p, i) => i % 3 === 1 && kit.near("lineLampWarm").lamp([p[0], p[1] + 1, p[2]], 0.2),
    );
  }
}

/** Where its lamps burn, in metres of the city: for the light on the road. */
export const LAMPS: readonly V3[] = [-1, 1].flatMap((side) =>
  deck
    .path(N1, S1, 45.7, side * 8)
    .map(([x, y, z]): V3 => [AT[0] + x * TZ + z * TX, y + 8.7, AT[2] - x * TX + z * TZ]),
);

export const goldenGate: Model = {
  id: "golden-gate-bridge",
  marks: [MARK],
  at: AT,
  bearing: deck.bearing,
  far: 2500,
  build(kit) {
    cables(kit, deck, CABLES);
    necklace(kit, CABLES, 45.7);
    tower(kit, -TOWER);
    tower(kit, TOWER);
    roadway(kit);
    archOverFort(kit);
    pylons(kit);
    ramp(kit);
    // Where the cables come down between the pylons.
    for (const x of [-X, X])
      for (const [z, out] of [
        [S1, 1],
        [N1, -1],
      ] as const)
        taper(
          kit.both("steelOrangeRed"),
          [x, z, 1.6, 6],
          [x, z + out, 1.2, 3],
          height(z) - 0.4,
          height(z) + 3,
        );
  },
};
