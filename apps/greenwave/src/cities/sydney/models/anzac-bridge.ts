/**
 * Anzac Bridge, 1995: two towers of concrete like slender diamonds, 120 m high, 345 m apart, and fans of 128 cables from them to both
 * edges of the deck. The race begins under the eastern one. Axes: -z to the city, the middle of the main span at 0.
 */
import { monotone } from "@vektor/hudson/landmarks/bridge";
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { beacon } from "@vektor/hudson/landmarks/steel";
import type { V3 } from "@vektor/shell";
import { cut, type P2, rank, rect } from "@vektor/shell/shape";
import place from "../../../../../../packages/cities/places/sydney.json";

const TABLE = place.landmarks.find((l) => l.id === 2)!.deck as [number, number, number][];
const [WEST, , , , EAST] = TABLE as unknown as [V3, V3, V3, V3, V3];
const AT: V3 = [-2172, 0, 787];
const LONG = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
/** Unit, to the west. */
const [TX, TZ] = [(WEST[0] - EAST[0]) / LONG, (WEST[1] - EAST[1]) / LONG];
const points = TABLE.map(([x, z, y]) => [(x - AT[0]) * TX + (z - AT[2]) * TZ, y] as const).toSorted(
  (a, b) => a[0] - b[0],
);
export const height = monotone(
  points.map((p) => p[0]),
  points.map((p) => p[1]),
);
const [FROM, TO] = [points[0]![0], points.at(-1)![0]];
const path = (step: number, x: number, lift: number, from = FROM, to = TO): V3[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i): V3 => {
    const z = from + ((to - from) * i) / n;
    return [x, height(z) + lift, z];
  });
};

export const TOWER = 172.5;
const TOP = 120;
/** Half the deck, and where a leg stands at each height. */
const EDGE = 16;
const LEG = [
  [-3, 9],
  [24, 20.2],
  [88, 3.1],
  [TOP, 2.1],
] as const;
const legAt = (y: number): number => {
  const i = Math.max(
    1,
    LEG.findIndex(([h]) => h >= y),
  );
  const [[a, p], [b, q]] = [LEG[i - 1]!, LEG[i]!];
  return p + ((q - p) * (y - a)) / (b - a);
};

function tower(kit: Kit, z: number): void {
  const road = height(z);
  kit.both("concrete").walls(cut(0, z, 32, 16, 4), { from: -8, to: 3 });
  const sizes: readonly P2[] = [
    [6, 9],
    [4.4, 7.4],
    [3.6, 6],
    [2.7, 5],
  ];
  // By night white light climbs up from the deck and fades.
  const stuffs = ["concrete", "concrete", "floodSteel"] as const;
  for (const s of [-1, 1]) {
    for (let i = 1; i < LEG.length; i++) {
      const [[a, p], [b, q]] = [LEG[i - 1]!, LEG[i]!];
      const [low, high] = [sizes[i - 1]!, sizes[i]!];
      const steps = i === 2 ? 4 : 1;
      for (let k = 0; k < steps; k++) {
        const at = (t: number) => ({
          x: s * (p + (q - p) * t),
          y: a + (b - a) * t,
          size: [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t] as const,
        });
        const [u, v] = [at(k / steps), at((k + 1) / steps)];
        const stuff = stuffs[i - 1]!;
        kit.near(stuff).walls(cut(u.x, z, ...u.size, 0.7), {
          from: u.y,
          to: v.y,
          into: cut(v.x, z, ...v.size, 0.7),
        });
        kit
          .far(stuff)
          .walls(rect(u.x, z, ...u.size), { from: u.y, to: v.y, into: rect(v.x, z, ...v.size) });
        // A seam between two lifts of concrete, a dark groove down the face.
        if (i > 1)
          kit.near("steelGrey").box([u.x, u.y, z], [u.size[0] + 0.12, 0.2, u.size[1] + 0.12]);
      }
    }
    beacon(kit, [s * 2.1, TOP + 1.4, z]);
    kit.near("lampWhite").box([s * 17.6, road + 0.6, z - 5.4], [1, 0.6, 0.6]);
    kit.near("lampWhite").box([s * 17.6, road + 0.6, z + 5.4], [1, 0.6, 0.6]);
  }
  kit.both("concrete").box([0, road - 4.4, z], [38, 3.4, 5]);
  kit.both("floodSteelWhite").box([0, 89, z], [7, 3.4, 5.2]);
  kit.near("concrete").box([0, TOP - 1, z], [6, 2, 4.6]);
  for (let y = 95; y < TOP - 3; y += 7) kit.near("concrete").box([0, y, z], [4, 0.8, 3]);
  // The flag over it.
  kit.near("lineWhite").line(
    [
      [0, TOP, z],
      [0, TOP + 14, z],
    ],
    0.13,
  );
  const cloth = Array.from({ length: 9 }, (_, i): V3[] => {
    const s = i / 8;
    const wave = Math.sin(s * 6) * 0.7 * s;
    return [
      [wave, TOP + 13.6 - s, z - s * 8.4],
      [wave, TOP + 9.2 - s, z - s * 8.4],
    ];
  });
  kit.near("seatBlue").grid(cloth).grid(cloth.toReversed());
}

function cables(kit: Kit, z: number): void {
  const N = 16;
  for (const side of [-1, 1])
    // Into the main span, and back to the shore.
    for (const [way, reach] of [
      [-Math.sign(z), 164],
      [Math.sign(z), 136],
    ] as const)
      for (let i = 0; i < N; i++) {
        const t = (i + 0.6) / N;
        const end = z + way * (12 + (reach - 12) * t);
        if (end < FROM || end > TO) continue;
        const y = 82 + 34 * t;
        const line: V3[] = [
          [side * EDGE, height(end) + 0.5, end],
          [side * legAt(y), y, z + way * 1.6],
        ];
        kit.near("lineFloodWhite").line(line, 0.13, rank(i, 9));
        if (i % 3 === 2) kit.far("lineFloodWhite").line(line, 0.13);
        // The sleeve of steel where it meets the deck.
        const [a, b] = [line[0]!, line[1]!];
        const k = 2.4 / Math.hypot(b[1] - a[1], b[2] - a[2]);
        kit
          .near("steelWhite")
          .bar(a, [a[0], a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], 0.4);
      }
}

export const anzacBridge: Model = {
  id: "anzac-bridge",
  marks: [2],
  at: AT,
  bearing: (Math.atan2(-TX, TZ) * 180) / Math.PI,
  far: 1300,
  build(kit) {
    kit.near("road").road(path(14, 0, -0.12), 2 * EDGE - 2.6, 8);
    kit.far("road").road(path(110, 0, -0.05), 2 * EDGE - 2.6, 8);
    kit.near("concrete").bars(path(30, 0, -0.6), 2 * EDGE, 0.9);
    for (const side of [-1, 1]) {
      kit.near("concrete").bars(path(30, side * EDGE, -0.9), 1.5, 2.2);
      kit.far("concrete").bars(path(110, side * (EDGE - 3), -0.9), 7, 2.2);
      kit.near("concrete").bars(path(15, side * (EDGE - 1.6), 0.45), 0.35, 0.95);
      for (const lift of [1.5, 2.2])
        kit.near("linePale").line(path(30, side * (EDGE + 0.5), lift), 0.05);
      path(4, side * (EDGE + 0.5), 0.2).forEach((p, i) =>
        kit.near("linePale").line([p, [p[0], p[1] + 2, p[2]]], 0.035, rank(i, 4)),
      );
      path(38, side * (EDGE - 1.6), 0.9).forEach((p) => {
        kit
          .near("linePale")
          .line([p, [p[0], p[1] + 9, p[2]], [p[0] - side * 2, p[1] + 9.5, p[2]]], 0.08);
        kit.near("lampWarm").box([p[0] - side * 2.2, p[1] + 9.4, p[2]], [0.8, 0.12, 0.3]);
        kit.far("lineLampWarm").lamp([p[0] - side * 2.2, p[1] + 9.4, p[2]], 0.32);
      });
    }
    // Beams from edge to edge below.
    path(9, 0, -1.7).forEach((p) => kit.near("concrete").box(p, [2 * EDGE, 1.7, 0.6]));
    for (const z of [-TOWER, TOWER]) {
      tower(kit, z);
      cables(kit, z);
    }
    // Piers under the ends.
    for (const z of [FROM + 6, 250, 310, TO - 6])
      for (const x of [-8, 8])
        kit.both("concrete").walls(cut(x, z, 3.4, 2.4, 0.6), { from: -3, to: height(z) - 2.4 });
  },
};
