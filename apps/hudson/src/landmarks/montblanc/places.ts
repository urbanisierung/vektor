/** Montenvers with its red train above the Mer de Glace, the round station on Punta Helbronner, the Emosson dam. */
import type { V3 } from "@vektor/shell";
import { windows } from "../allgaeu/parts";
import { house, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { needles } from "./rock";
import { local, railing, ropeway } from "./ropes";

const MONTENVERS: V3 = [1340, 1900, -2500];
const here = (points: readonly P2[]): P2[] =>
  points.map(([x, z]) => [x - MONTENVERS[0], z - MONTENVERS[2]]);

/** The rack railway from the valley, as the map has it, on the map's ground. */
const TRACK: readonly V3[] = [
  [-1905, 1044, -1400],
  [-1850, 1045, -1441],
  [-1305, 1114, -1800],
  [-1027, 1154, -2099],
  [-808, 1189, -2218],
  [-713, 1215, -2182],
  [-756, 1243, -2046],
  [-809, 1281, -1774],
  [-763, 1359, -1632],
  [-628, 1439, -1664],
  [-586, 1394, -1815],
  [-425, 1439, -1964],
  [-264, 1490, -2063],
  [-69, 1548, -2163],
  [47, 1583, -2283],
  [151, 1601, -2441],
  [303, 1636, -2494],
  [432, 1651, -2557],
  [554, 1673, -2607],
  [674, 1717, -2614],
  [817, 1747, -2617],
  [947, 1774, -2634],
  [1022, 1772, -2716],
  [1085, 1807, -2730],
  [1144, 1838, -2699],
  [1192, 1850, -2696],
  [1252, 1856, -2721],
  [1301, 1861, -2718],
  [1355, 1877, -2662],
  [1348, 1891, -2590],
  [1341, 1904, -2516],
  [1340, 1915, -2450],
  [1352, 1917, -2396],
];

function car(kit: Kit, a: V3, b: V3): void {
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  for (const [stuff, y, h, w] of [
    ["steelDark", 0.8, 0.8, 2.2],
    ["steelRed", 1.8, 1.3, 2.7],
    ["glass", 3, 1.1, 2.6],
    ["steelRed", 3.75, 0.4, 2.75],
    ["roofPale", 4.2, 0.5, 2.2],
  ] as const)
    placed(kit.both(stuff), mid, yaw, (s) => s.box([0, y, 0], [13, h, w]));
  for (let x = -6; x <= 6; x += 2)
    placed(kit.near("steelRed"), mid, yaw, (s) => s.box([x, 3, 0], [0.25, 1.2, 2.72]));
}

const montenvers: Model = {
  id: "montenvers",
  marks: [2],
  at: MONTENVERS,
  far: 2000,
  build(kit) {
    const track = TRACK.map((p) => local(MONTENVERS, p));
    for (let i = 1; i < track.length; i++) {
      const [a, b] = [track[i - 1]!, track[i]!];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const [sx, sz] = [(-(b[2] - a[2]) / l) * 0.6, ((b[0] - a[0]) / l) * 0.6];
      // Pieces of 40 m, so that the bed does not leave the ground.
      kit.both("steelBrown").bar([a[0], a[1] + 0.4, a[2]], [b[0], b[1] + 0.4, b[2]], 2.6, 0.7);
      for (const k of [-1, 0, 1])
        kit.near("lineDark").line(
          [
            [a[0] + sx * k, a[1] + 0.9, a[2] + sz * k],
            [b[0] + sx * k, b[1] + 0.9, b[2] + sz * k],
          ],
          0.07,
        );
    }
    // The stone viaduct in the last bends.
    for (let i = 23; i < 28; i++) {
      const [x, y, z] = track[i]!;
      kit.both("graniteGrey").box([x, y - 10, z], [7, 20, 7]);
      kit
        .both("graniteGrey")
        .bar(
          [x, y - 1.2, z],
          [track[i + 1]![0], track[i + 1]![1] - 1.2, track[i + 1]![2]],
          4.4,
          2.4,
          true,
        );
    }
    // Two trains: one at the platform, one on the way up.
    car(kit, track[31]!, [track[31]![0] + 1.6, track[31]![1] + 3, track[31]![2] + 13]);
    car(
      kit,
      [track[31]![0] + 1.8, track[31]![1] + 3.4, track[31]![2] + 15],
      [track[31]![0] + 3.4, track[31]![1] + 6.5, track[31]![2] + 28],
    );
    car(kit, track[26]!, [track[26]![0] + 13, track[26]![1] + 1.4, track[26]![2]]);

    // The old hotel of 1880: five storeys of grey granite, red shutters.
    const hotel = here([
      [1320, -2590],
      [1333, -2585],
      [1351, -2624],
      [1338, -2630],
    ]);
    const y = 1890 - MONTENVERS[1];
    house(kit, hotel, {
      from: y - 6,
      eaves: y + 16,
      wall: "graniteGrey",
      roof: "slate",
      slopes: [[5, 5]],
      dormers: 5,
    });
    windows(
      kit,
      hotel,
      [2, 5.4, 8.8, 12.2].map((h) => ({
        y: y + h,
        w: 1.1,
        h: 1.9,
        bay: 3.2,
        flat: true,
        frame: "brownstone",
        pane: "warmWindow",
      })),
    );
    // The station's chalets, the terrace and the platform.
    for (const [x, z, w, d] of [
      [1366, -2420, 9, 20],
      [1368, -2396, 8, 14],
    ] as const) {
      const chalet = here([
        [x - w / 2, z - d / 2],
        [x + w / 2, z - d / 2],
        [x + w / 2, z + d / 2],
        [x - w / 2, z + d / 2],
      ]);
      const g = 1910 - MONTENVERS[1];
      house(kit, chalet, {
        from: g - 5,
        eaves: g + 6,
        wall: "brickPale",
        roof: "steelRed",
        slopes: [[w / 2 - 0.3, 3]],
      });
    }
    kit
      .both("concrete")
      .box([1347 - MONTENVERS[0], 1915 - 1900 - 2, -2420 - MONTENVERS[2]], [4, 6, 55]);
    // The small cabins down to the ice.
    ropeway(kit, MONTENVERS, {
      points: [
        [1389, 1912, -2337],
        [1495, 1868, -2168],
        [1638, 1812, -1940],
        [1680, 1796, -1876],
      ],
      sag: 8,
      gauge: 3,
      pylons: 20,
      cabins: [
        [0, 0.5, 1],
        [1, 0.6, -1],
      ],
    });
    kit.solid([-12, -8, -100], [6, -8, -122], 14, 30);
  },
};

const facets = (r: number, turn = 0): P2[] => circle(0, 0, r, 14, turn);

const HELBRONNER: V3 = [2465, 3400, 7125];
const helbronner: Model = {
  id: "punta-helbronner",
  marks: [3],
  at: HELBRONNER,
  far: 2500,
  build(kit) {
    needles(kit, HELBRONNER, [
      {
        x: 2465,
        z: 7125,
        top: 3432,
        foot: 3270,
        base: 3385,
        r: 30,
        seed: 201,
        taper: 0.2,
        snow: 3000,
      },
      {
        x: 2450,
        z: 7098,
        top: 3428,
        foot: 3280,
        base: 3390,
        r: 16,
        seed: 202,
        taper: 0.4,
        snow: 3000,
      },
      {
        x: 2492,
        z: 7140,
        top: 3418,
        foot: 3250,
        base: 3375,
        r: 20,
        seed: 203,
        taper: 0.4,
        snow: 3000,
      },
    ]);
    // A faceted crystal of glass and steel that widens upwards, under a round terrace.
    kit.both("concrete").walls(facets(13), { from: 20, to: 36 });
    const floors = [
      [36, 16, 19],
      [43, 19, 22.5],
      [50, 22.5, 21],
      [57, 21, 15],
    ] as const;
    floors.forEach(([y, r, to], i) => {
      const [turn, next] = [i * 0.11, (i + 1) * 0.11];
      kit
        .both(i % 2 ? "curtainBlue" : "glass")
        .walls(facets(r, turn), { from: y, to: y + 6.2, into: facets(to, next), top: false });
      kit
        .both("steelWhite")
        .walls(facets(to + 0.7, next), { from: y + 6.2, to: y + 7, bottom: true });
      for (let k = 0; k < 14; k++) {
        const [a, b] = [facets(r + 0.1, turn)[k]!, facets(to + 0.1, next)[k]!];
        kit.near("linePale").line(
          [
            [a[0], y, a[1]],
            [b[0], y + 6.2, b[1]],
          ],
          0.2,
        );
      }
    });
    kit.both("steelPale").walls(facets(7), { from: 64, to: 68 });
    kit.both("glass").walls(facets(5), { from: 68, to: 71 });
    kit.both("steelWhite").walls(facets(8), { from: 71, to: 71.6, bottom: true });
    railing(kit, facets(20), 64);
    railing(kit, facets(7.8), 71.6);
    kit.near("lineRed").line(
      [
        [0, 71, 0],
        [0, 86, 0],
      ],
      0.2,
    );
    // The terrace that stands out to the east, and the passage to the lift.
    kit.both("steelPale").walls(circle(25, 4, 9, 20), { from: 49, to: 50, bottom: true });
    railing(kit, circle(25, 4, 8.8, 20), 50);
    kit.near("steelDark").bar([14, 40, 2], [29, 49, 5], 0.8);
    kit.both("steelGrey").bar([-10, 42, -4], [-28, 40, -18], 7, 6, true);
    kit.solid([0, 34, 0], [0, 71, 0], 40, 40);
    // Skyway: round cabins down towards Courmayeur.
    ropeway(kit, HELBRONNER, {
      points: [
        [2476, 3444, 7144],
        [2880, 2492, 8480],
      ],
      sag: 45,
      big: true,
      cabins: [
        [0, 0.2, 1],
        [0, 0.8, -1],
      ],
    });
  },
};

/** The upstream edge of the crest, from the eastern end to the western, as the map has it. */
const CREST: readonly P2[] = [
  [2692, -17514],
  [2641, -17526],
  [2590, -17529],
  [2540, -17522],
  [2495, -17504],
  [2455, -17478],
  [2424, -17452],
  [2398, -17410],
  [2380, -17372],
  [2364, -17343],
  [2335, -17336],
  [2300, -17310],
  [2262, -17268],
];
const DAM: V3 = [2440, 1918, -17400];
/** A smooth line through the points, `n` pieces between two. */
function smooth(points: readonly P2[], n: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [
      points[i - 1] ?? points[i]!,
      points[i]!,
      points[i + 1]!,
      points[i + 2] ?? points[i + 1]!,
    ];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = (j: 0 | 1): number =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

const lean = (depth: number): number => 9 + depth * 0.32 + depth * depth * 0.0006;

const dam: Model = {
  id: "emosson-dam",
  at: DAM,
  far: 2500,
  build(kit) {
    for (const [level, pieces, rows] of [
      ["near", 6, 14],
      ["far", 2, 5],
    ] as const) {
      const line = smooth(CREST, pieces);
      const normal = line.map((_, i): P2 => {
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      });
      const put = (i: number, off: number, y: number): V3 =>
        local(DAM, [line[i]![0] + normal[i]![0] * off, y, line[i]![1] + normal[i]![1] * off]);
      // The wall towards the valley leans and curves, the one in the lake stands upright.
      const face = Array.from({ length: rows + 1 }, (_, r) => {
        const depth = 222 * (1 - r / rows);
        return line.map((_p, i) => put(i, lean(depth), 1931 - depth));
      });
      kit[level]("concrete").grid(face.toReversed());
      kit[level]("concrete").grid([
        line.map((_p, i) => put(i, 0, 1760)),
        line.map((_p, i) => put(i, 0, 1931)),
      ]);
      kit[level]("roofPale").grid([
        line.map((_p, i) => put(i, 0, 1931)),
        line.map((_p, i) => put(i, 9, 1931)),
      ]);
      for (const end of [0, line.length - 1])
        kit[level]("concrete").facing(
          [
            put(end, 0, 1931),
            put(end, lean(0), 1931),
            put(end, lean(170), 1761),
            put(end, 0, 1761),
          ],
          [end ? -1 : 1, 0, 0],
        );
      if (level === "far") continue;
      // Joints between the blocks, galleries, the parapet with its posts, the gates of the spillway.
      line.forEach((_p, i) => {
        if (i % 3 === 0)
          kit.near("lineGrey").line(
            face
              .map((row) => row[i]!)
              .map(([x, y, z]): V3 => [x + normal[i]![0] * 0.4, y, z + normal[i]![1] * 0.4]),
            0.15,
          );
        kit.near("concrete").box(put(i, 9, 1932), [1, 2, 1]);
      });
      for (const depth of [2.5, 45, 90])
        kit.near(depth < 10 ? "lineDark" : "lineGrey").line(
          line.map((_p, i) => put(i, lean(depth) + 0.5, 1931 - depth)),
          depth < 10 ? 0.5 : 0.2,
        );
      for (const off of [0, 9])
        kit.near("linePale").line(
          line.map((_p, i) => put(i, off, 1933)),
          0.12,
        );
      for (let i = 24; i <= 34; i += 2)
        kit.near("black").box(put(i, lean(9) - 0.6, 1922), [3.4, 4, 3.4]);
    }
    const line = smooth(CREST, 1);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      kit.solid(local(DAM, [a[0], 1840, a[1]]), local(DAM, [b[0], 1840, b[1]]), 24, 184);
    }
    // The visitors' house and the chapel's little tower at the eastern end.
    kit.both("brickPale").box(local(DAM, [2712, 1935, -17522]), [22, 10, 14]);
    kit.both("steelRed").box(local(DAM, [2712, 1941, -17522]), [24, 2, 16]);
  },
};

export const PLACES: readonly Model[] = [montenvers, helbronner, dam];
