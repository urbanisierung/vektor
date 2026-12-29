/** The bridges of the Seine that one sees from the quays: arches, cornices and balustrades of stone under the roads of the map. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";
import { balustrade, columns, group } from "@vektor/hudson/landmarks/parts";

/** The water stands about here. */
const WATER = 26.5;

interface Span {
  id: string;
  /** Both ends of its middle line, on the quays. */
  a: P2;
  b: P2;
  /** Heights of its road: at a, in the middle, at b. */
  high: V3;
  wide: number;
  arches: number;
  /** Flat arches of iron between the piers. */
  iron?: boolean;
  /** The map has no road on it. */
  road?: boolean;
}
const SPANS: readonly Span[] = [
  {
    id: "iena",
    a: [-2262, 155],
    b: [-2150, 264],
    high: [34.2, 37.3, 35.3],
    wide: 33,
    arches: 5,
    road: true,
  },
  {
    id: "alma",
    a: [-1493, -127],
    b: [-1502, -260],
    high: [35.7, 39.4, 38],
    wide: 40,
    arches: 2,
    iron: true,
    road: true,
  },
  {
    id: "pont-des-invalides",
    a: [-862, -136],
    b: [-867, -280],
    high: [35.2, 37.6, 35.9],
    wide: 18,
    arches: 4,
  },
  {
    id: "pont-concorde",
    a: [-224, -118],
    b: [-158, -254],
    high: [34, 36.6, 33.2],
    wide: 34,
    arches: 5,
    road: true,
  },
  { id: "pont-royal", a: [541, 223], b: [589, 126], high: [37.4, 38.5, 34.3], wide: 17, arches: 5 },
  {
    id: "carrousel",
    a: [764, 316],
    b: [809, 197],
    high: [37.8, 39.4, 35.9],
    wide: 31,
    arches: 3,
    road: true,
  },
  {
    id: "pont-neuf",
    a: [1477, 371],
    b: [1416, 485],
    high: [37.7, 35.6, 31.4],
    wide: 21,
    arches: 6,
    road: true,
  },
  {
    id: "pont-au-change",
    a: [1788, 603],
    b: [1825, 511],
    high: [33, 36.7, 36.6],
    wide: 29,
    arches: 3,
    road: true,
  },
  {
    id: "pont-notre-dame",
    a: [1918, 663],
    b: [1955, 565],
    high: [33.6, 37.5, 37],
    wide: 20,
    arches: 3,
    iron: true,
  },
  {
    id: "arcole",
    a: [2060, 726],
    b: [2095, 655],
    high: [34.7, 37.6, 38.2],
    wide: 20,
    arches: 1,
    iron: true,
  },
  {
    id: "louis-philippe",
    a: [2334, 912],
    b: [2386, 833],
    high: [32, 35.6, 35.8],
    wide: 15,
    arches: 3,
  },
  { id: "marie", a: [2558, 1019], b: [2601, 943], high: [33.1, 35.8, 37.5], wide: 22, arches: 5 },
];

function bridge({ id, a, b, high, wide, arches, iron, road }: Span): Model {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const half = long / 2;
  /** Height of the road `t` metres from the middle, along the bridge from a (-) to b (+). */
  const deck = (t: number): number => {
    const u = t / half;
    return high[1] + ((high[2] - high[0]) / 2) * u + ((high[0] + high[2]) / 2 - high[1]) * u * u;
  };
  return {
    id,
    at: [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2],
    // Its front looks along it to b.
    bearing: (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI,
    far: 500,
    build(kit) {
      const stone = iron ? "steelGreen" : "floodStoneMid";
      const pier = iron ? 5 : Math.min(6, (long / arches) * 0.2);
      const bay = long / arches;
      const step = Math.max(2, long / 24);
      const top: P2[] = [];
      for (let t = -half; t <= half + 0.01; t += step) top.push([t, deck(t) - 0.5]);
      const holes = Array.from({ length: arches }, (_, i): P2[] => {
        const x = -half + (i + 0.5) * bay;
        const crown = Math.min(deck(x - bay / 3), deck(x + bay / 3), deck(x)) - (iron ? 1.6 : 1.5);
        const w = bay - pier;
        // Flat arches: a piece of a circle from pier to pier.
        const foot = iron
          ? Math.max(WATER + 2.6, crown - w * 0.12)
          : Math.max(WATER + 0.6, crown - w / 2);
        const curve = Array.from({ length: 15 }, (__, k): P2 => {
          const u = -1 + (2 * k) / 14;
          return [x + (u * w) / 2, foot + (crown - foot) * Math.sqrt(1 - u * u * 0.98)];
        });
        return [[x - w / 2, WATER - 1.5], ...curve, [x + w / 2, WATER - 1.5]];
      });
      const face: P2[] = [[half, WATER - 2], [-half, WATER - 2], ...top];
      kit.both(stone).plate(face, holes, [0, 0, 0], [0, 0, -1], [0, 1, 0], wide);
      if (road) {
        const path = top.map(([t, y]): V3 => [0, y + 0.52, -t]);
        kit.both("road").road(path, Math.min(14.4, wide - 6), 4);
        for (const side of [-1, 1]) {
          const w = (wide - Math.min(14.4, wide - 6)) / 2;
          for (let i = 1; i < path.length; i++)
            kit
              .both("limestone")
              .bar(
                [side * (wide / 2 - w / 2), path[i - 1]![1] + 0.02, path[i - 1]![2]],
                [side * (wide / 2 - w / 2), path[i]![1] + 0.02, path[i]![2]],
                w,
                0.3,
              );
        }
      }
      for (const side of [-1, 1]) {
        for (let i = 1; i < top.length; i++) {
          const p = (k: number, out: number, up = 0): V3 => [
            side * (wide / 2 + out),
            top[k]![1] + up,
            -top[k]![0],
          ];
          kit.near(iron ? "steelGreen" : "floodStone").bar(p(i - 1, 0.2), p(i, 0.2), 0.7, 0.55);
          balustrade(
            kit,
            p(i - 1, 0.1, 0.35),
            p(i, 0.1, 0.35),
            iron ? "floodStoneMid" : "floodStone",
          );
        }
        for (let i = 0; i < arches; i++) {
          const x = -half + (i + 0.5) * bay;
          // A ring of cut stones around each arch, a lamp in the vault by its light on the water.
          const ring = holes[i]!.slice(1, -1);
          for (let k = 1; k < ring.length; k++)
            kit
              .near(iron ? "steelGreen" : "floodStone")
              .bar(
                [side * (wide / 2 + 0.06), ring[k - 1]![1] + 0.35, -ring[k - 1]![0]],
                [side * (wide / 2 + 0.06), ring[k]![1] + 0.35, -ring[k]![0]],
                0.35,
                0.7,
              );
          if (i === 0) continue;
          // Piers with a pointed bow against the stream, a lamp post on each.
          const z = -(x - bay / 2);
          const bow: P2[] = [
            [side * (wide / 2 - 0.5), z - pier / 2],
            [side * (wide / 2 + pier * 0.55), z],
            [side * (wide / 2 - 0.5), z + pier / 2],
          ];
          const y = deck(x - bay / 2);
          kit
            .near(iron ? "floodStoneMid" : "floodStone")
            .walls(bow, { from: WATER - 2, to: y - 3 });
          kit
            .near("bronzeDark")
            .bar([side * (wide / 2), y + 0.7, z], [side * (wide / 2), y + 4.4, z], 0.14);
          for (const s of [-1, 0, 1])
            kit.near("lampWarm").lathe(
              [side * (wide / 2), y + 4.2 + (s ? 0 : 0.6), z + s * 0.62],
              [
                [0, 0.1],
                [0.16, 0.22],
                [0.4, 0.22],
                [0.56, 0],
              ],
              8,
            );
          kit
            .near("bronzeDark")
            .bar(
              [side * (wide / 2), y + 4.15, z - 0.62],
              [side * (wide / 2), y + 4.15, z + 0.62],
              0.08,
            );
        }
      }
    },
  };
}

/** Pont Alexandre III, 1900: one flat arch of steel, four pylons with gilded horses, rows of candelabra. */
const alexandre: Model = {
  id: "alexandre",
  marks: [7],
  at: [-634, 0, -215.5],
  bearing: 4.6,
  far: 900,
  build(kit) {
    const [half, wide] = [74, 39];
    const deck = (t: number): number => 36.9 - (t / half) ** 2 * (t < 0 ? 3.4 : 2.1);
    // From south (-) to north (+).
    const rows: V3[] = Array.from({ length: 25 }, (_, i): V3 => {
      const t = -half + (i / 24) * half * 2;
      return [0, deck(t), -t];
    });
    const span = 53.5;
    const curve = Array.from({ length: 21 }, (_, k): P2 => {
      const u = -1 + k / 10;
      return [u * span, 29.6 + 5.4 * (1 - u * u)];
    });
    const face: P2[] = [
      [half, WATER - 2],
      [-half, WATER - 2],
      ...rows.map(([, y, z]): P2 => [-z, y - 0.4]),
    ];
    kit
      .both("floodStoneMid")
      .plate(
        face,
        [[[-span, WATER - 1.5], ...curve, [span, WATER - 1.5]]],
        [0, 0, 0],
        [0, 0, -1],
        [0, 1, 0],
        wide - 1,
      );
    for (const side of [-1, 1]) {
      const x = side * (wide / 2);
      for (let k = 1; k < curve.length; k++) {
        const [p, q] = [curve[k - 1]!, curve[k]!];
        kit.both("steelPale").bar([x, p[1] + 0.4, -p[0]], [x, q[1] + 0.4, -q[0]], 0.6, 1);
        if (k % 2)
          kit.near("floodGold").box([x + side * 0.2, deck(p[0]) - 1, -p[0]], [0.4, 1.1, 2.2]);
      }
      for (let i = 1; i < rows.length; i++) {
        const p = (k: number, up: number): V3 => [x, rows[k]![1] + up, rows[k]![2]];
        kit.both("floodCream").bar(p(i - 1, -0.2), p(i, -0.2), 0.9, 0.5);
        balustrade(kit, p(i - 1, 0.05), p(i, 0.05), "floodStone");
      }
      // Pavements beside the road of the map.
      for (let i = 1; i < rows.length; i++) {
        const p = (k: number): V3 => [side * 13.2, rows[k]![1] - 0.12, rows[k]![2]];
        kit.both("graniteGrey").bar(p(i - 1), p(i), 11.6, 0.3);
      }
      // Candelabra with globes.
      for (let i = 0; i < 9; i++) {
        const t = -half + 14 + i * 15.1;
        if (Math.abs(t) > half - 12) continue;
        const y = deck(t) + 1.1;
        kit.near("floodGold").lathe(
          [x, y, -t],
          [
            [0, 0.4],
            [0.4, 0.34],
            [0.6, 0.14],
            [1.6, 0.12],
            [1.8, 0.24],
            [2, 0.1],
            [4.4, 0.07],
          ],
          8,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const p: V3 = [x + Math.cos(a) * 0.6, y + 3.4, -t + Math.sin(a) * 0.6];
          kit.near("floodGold").bar([x, y + 2.6, -t], p, 0.07);
          kit.near("lampWarm").lathe(
            p,
            [
              [0, 0.1],
              [0.16, 0.24],
              [0.34, 0.24],
              [0.5, 0],
            ],
            8,
          );
        }
        kit.near("lampWarm").lathe(
          [x, y + 4.4, -t],
          [
            [0, 0.1],
            [0.2, 0.3],
            [0.42, 0.3],
            [0.6, 0],
          ],
          8,
        );
        kit.far("lampWarm").box([x, y + 3.8, -t], [1.2, 1.2, 1.2]);
      }
    }
    for (const z of [-66.5, 66.5])
      for (const side of [-1, 1]) {
        const [x, foot] = [side * 25, 33.6];
        const box = (
          w: number,
          from: number,
          to: number,
          stuff: "floodCream" | "floodStone" = "floodStone",
        ): void => {
          const o: P2[] = [
            [x - w / 2, z - w / 2],
            [x + w / 2, z - w / 2],
            [x + w / 2, z + w / 2],
            [x - w / 2, z + w / 2],
          ];
          kit.both(stuff).walls(o, { from: foot + from, to: foot + to, bottom: true });
        };
        box(6.6, -3, 1.6);
        box(4.9, 1.6, 2.4, "floodCream");
        box(3.4, 2.4, 12.4);
        const s = 1.95;
        columns(
          kit,
          [
            [x - s, foot + 2.4, z - s],
            [x + s, foot + 2.4, z - s],
            [x + s, foot + 2.4, z + s],
            [x - s, foot + 2.4, z + s],
          ],
          10,
          0.42,
          "floodCream",
          8,
        );
        box(5.6, 12.4, 13.6, "floodCream");
        box(4.4, 13.6, 15.2);
        // Fame holds back a winged horse, all in gold.
        const y = foot + 15.2;
        const gold = kit.both("floodGold");
        gold.bar([x, y + 2.3, z - 1.9], [x, y + 2.7, z + 1.4], 1.1, 1.3, true);
        gold.bar([x, y + 2.8, z - 1.7], [x, y + 4.6, z - 2.7], 0.6, 0.9, true);
        gold.bar([x, y + 4.5, z - 2.5], [x, y + 4.1, z - 3.7], 0.45, 0.55, true);
        for (const w of [-1, 1]) {
          gold.bar([x + w * 0.3, y, z + 1.3], [x + w * 0.35, y + 2.4, z + 1.3], 0.32);
          gold.bar(
            [x + w * 0.3, y + 1.9, z - 1.7],
            [x + w * 0.3, y + 1.6, z - 2.9],
            0.3,
            0.3,
            true,
          );
          gold.bar([x + w * 0.5, y + 3, z - 0.6], [x + w * 1.7, y + 5.4, z + 1.5], 0.22, 1.6, true);
        }
        group(kit, [x + side * 1.2, y, z - 0.4], [1, 3.9, 0.8], 1, "floodGold");
      }
  },
};

/** The road under the metro, as the map has it: height by metres from the middle. */
const road = (t: number): number => 40.6 - (t < -47 ? (t + 47) ** 2 * 0.0007 : (t + 47) * 0.0475);

/** The metro over the Pont de Bir-Hakeim, 1905: its viaduct stands on slim iron columns in the middle of the bridge. */
const birHakeim: Model = {
  id: "bir-hakeim",
  at: [-2530.8, 0, 675.9],
  bearing: 146.7,
  far: 900,
  build(kit) {
    const half = 104;
    const rail = 49.6;
    const iron = kit.both("steelGreen");
    for (let t = -half; t <= half; t += 8) {
      for (const x of [-1.9, 1.9]) {
        const y = road(t) - 0.4;
        kit.near("steelGreen").lathe(
          [x, y, -t],
          [
            [0, 0.36],
            [0.9, 0.32],
            [1, 0.24],
            [rail - y - 2.4, 0.2],
            [rail - y - 2.2, 0.3],
            [rail - y - 1.9, 0.34],
          ],
          10,
        );
        kit.far("steelGreen").box([x, (y + rail) / 2, -t], [0.5, rail - y, 0.5], false);
        // Arches from column to column carry the girder.
        if (t < half)
          for (let k = 0; k < 6; k++) {
            const p = (i: number): V3 => {
              const u = i / 6;
              return [x, rail - 1.9 + Math.sin(u * Math.PI) * 1, -(t + u * 8)];
            };
            kit.near("steelGreen").bar(p(k), p(k + 1), 0.26, 0.3);
          }
      }
      kit.near("steelGreen").bar([-3.6, rail - 1.3, -t], [3.6, rail - 1.3, -t], 0.3, 0.9, true);
      // Lamps hang between the columns.
      kit.near("lampWarm").lathe(
        [0, rail - 2.9, -t],
        [
          [0, 0],
          [0.2, 0.26],
          [0.5, 0.22],
          [0.6, 0.05],
        ],
        8,
      );
      kit.near("bronzeDark").bar([0, rail - 2.3, -t], [0, rail - 1.3, -t], 0.05);
    }
    for (const x of [-3.7, 3.7]) {
      iron.bar([x, rail - 0.7, half], [x, rail - 0.7, -half], 0.3, 1.3, true);
      kit.near("steelGreen").bar([x, rail + 1.1, half], [x, rail + 1.1, -half], 0.1, 0.1);
      for (let t = -half; t <= half; t += 2)
        kit.near("steelGreen").box([x, rail + 0.5, -t], [0.08, 1.1, 0.08]);
    }
    iron.box([0, rail - 0.55, 0], [7.2, 0.3, half * 2]);
    // The bridge under it: steel arches from pier to pier, a lit cornice.
    for (const side of [-1, 1])
      for (const [from, to] of [
        [-88, -40],
        [-34, 34],
        [40, 88],
      ] as const)
        for (let k = 0; k < 12; k++) {
          const p = (i: number): V3 => {
            const u = i / 12;
            const t = from + (to - from) * u;
            return [
              side * 13.6,
              Math.min(road(t) - 1, 29 + Math.sin(u * Math.PI) ** 0.7 * 9.6),
              -t,
            ];
          };
          iron.bar(p(k), p(k + 1), 0.6, 1.2);
          const [a, b] = [p(k), p(k + 1)];
          kit.near("steelGreen").bar([a[0], a[1], a[2]], [a[0], road(-a[2]) - 0.8, a[2]], 0.18);
          kit.near("steelGreen").bar([a[0], a[1], a[2]], [b[0], road(-b[2]) - 0.8, b[2]], 0.14);
        }
    for (const t of [-37, 37]) {
      kit
        .both("floodStoneMid")
        .box([0, (WATER - 2 + road(t) - 1) / 2, -t], [30, road(t) + 1 - WATER, 5.5]);
      for (const x of [-14.6, 14.6])
        group(kit, [x, road(t) - 4.6, -t], [2.6, 3.6, 2], 3, "floodCopper");
    }
  },
};

export const BRIDGES: readonly Model[] = [...SPANS.map(bridge), alexandre, birHakeim];
