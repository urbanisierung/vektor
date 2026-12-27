/** The bridges over the river: the wide one that the course takes, with its four stone houses, and those one sees from Wacker Drive. All of them open. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { rect } from "@vektor/shell/shape";
import file from "../../../../data/chicago.json";
import { readCourse } from "../../../course/course";

type P2 = readonly [number, number];
/** From a middle: metres to the right of the way from a to b, up, ahead. */
type Put = (right: number, up: number, on: number) => V3;

/** A keeper's house of limestone with a copper roof, floodlit: `foot` and `top` of its walls. */
function house(
  kit: Kit,
  [x, y, z]: V3,
  yaw: number,
  size: number,
  foot: number,
  high: number,
): void {
  const at: V3 = [x, y, z];
  const half = size / 2;
  kit
    .both("floodStoneMid")
    .place(at, yaw)
    .walls(rect(0, 0, size, size), { from: foot, to: high });
  const near = kit.near("floodStone").place(at, yaw);
  near.walls(rect(0, 0, size + 0.5, size + 0.5), { from: 0, to: 1.1 });
  near.walls(rect(0, 0, size + 0.3, size + 0.3), { from: high * 0.52, to: high * 0.52 + 0.35 });
  near.walls(rect(0, 0, size + 1, size + 1), { from: high - 0.5, to: high, bottom: true });
  const [glass, stone] = [kit.near("warmWindow").place(at, yaw), near];
  for (const side of [0, 1, 2, 3]) {
    const [s, c] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][side] as [number, number];
    const put = (u: number, v: number, out: number): V3 => [
      c * u + s * (half + out),
      v,
      s * u - c * (half + out) * -1,
    ];
    for (const u of [-size * 0.24, size * 0.24])
      for (const [low, tall] of [
        [1.6, high * 0.3],
        [high * 0.6, high * 0.25],
      ] as const) {
        glass.facing(
          [
            put(u - 0.42, low, 0.03),
            put(u + 0.42, low, 0.03),
            put(u + 0.42, low + tall, 0.03),
            put(u - 0.42, low + tall, 0.03),
          ],
          [s, 0, c],
        );
        stone.bar(put(u - 0.62, low - 0.1, 0.1), put(u + 0.62, low - 0.1, 0.1), 0.25, 0.2);
        stone.bar(
          put(u - 0.62, low + tall + 0.1, 0.1),
          put(u + 0.62, low + tall + 0.1, 0.1),
          0.25,
          0.25,
        );
      }
    // Flat pillars at the corners.
    for (const u of [-half + 0.35, half - 0.35])
      stone.bar(put(u, 1, 0.08), put(u, high - 0.5, 0.08), 0.6, 0.25);
  }
  kit
    .both("floodCopperMid")
    .place(at, yaw)
    .walls(rect(0, 0, size + 0.4, size + 0.4), {
      from: high,
      to: high + size * 0.42,
      into: rect(0, 0, size * 0.5, size * 0.5),
    });
  kit
    .near("lineDark")
    .place(at, yaw)
    .line(
      [
        [0, high + size * 0.4, 0],
        [0, high + size * 0.4 + 5, 0],
      ],
      0.05,
    );
  kit
    .both("lineLampWarm")
    .place(at, yaw)
    .lamp([0, high + size * 0.42 + 0.3, 0], 0.18);
  for (const s of ["floodStone", "warmWindow", "lineDark"] as const) kit.near(s).place();
  for (const s of ["floodStoneMid", "floodCopperMid", "lineLampWarm"] as const) kit.both(s).place();
}

/** Lattice between two chords: `low` and `top` give their heights at t from 0 to 1. */
function truss(
  kit: Kit,
  put: Put,
  right: number,
  long: number,
  [low, top]: readonly [(t: number) => number, (t: number) => number],
  panels: number,
  thick: number,
): void {
  const steel = kit.near("steelRed");
  for (let i = 0; i < panels; i++) {
    const [t, u] = [i / panels, (i + 1) / panels];
    const at = (v: number, h: number): V3 => put(right, h, v * long);
    steel.bar(at(t, low(t)), at(u, low(u)), thick, thick);
    steel.bar(at(t, top(t)), at(u, top(u)), thick, thick);
    steel.bar(at(u, low(u)), at(u, top(u)), thick * 0.55, thick * 0.55);
    steel.bar(
      ...(i < panels / 2
        ? ([at(t, top(t)), at(u, low(u))] as const)
        : ([at(t, low(t)), at(u, top(u))] as const)),
      thick * 0.45,
      thick * 0.45,
    );
    if (i % 3 === 0) {
      const v = Math.min(1, (i + 3) / panels);
      kit.far("steelRed").bar(at(t, low(t)), at(v, low(v)), 0.7, 0.7);
      kit.far("steelRed").bar(at(t, top(t)), at(v, top(v)), 0.7, 0.7);
    }
  }
}

interface Span {
  id: string;
  a: P2;
  b: P2;
  wide: number;
  /** Of the road, in the middle. */
  y?: number;
  /** The railway runs on an upper storey: trusses as high as that. */
  railway?: boolean;
}
const SPANS: readonly Span[] = [
  { id: "wabash-bridge", a: [0, 198], b: [31, 267], wide: 19 },
  { id: "state-bridge", a: [-85, 236], b: [-84, 309], wide: 34 },
  { id: "dearborn-bridge", a: [-211, 243], b: [-210, 311], wide: 18 },
  { id: "clark-bridge", a: [-335, 243], b: [-333, 316], wide: 18 },
  { id: "la-salle-bridge", a: [-457, 243], b: [-456, 314], wide: 21 },
  { id: "wells-bridge", a: [-580, 224], b: [-579, 325], wide: 18, railway: true },
  { id: "franklin-bridge", a: [-752, 260], b: [-710, 323], wide: 19 },
  { id: "lake-bridge", a: [-934, 474], b: [-844, 474], wide: 18, railway: true },
  { id: "columbus-bridge", a: [545, 118], b: [521, 200], wide: 34, y: 7.5 },
];

const span = ({ id, a, b, wide, y = 6.3, railway }: Span): Model => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ax, az] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const at: V3 = [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2];
  const put: Put = (right, up, on) => [
    a[0] - at[0] + ax * on - az * right,
    up,
    a[1] - at[2] + az * on + ax * right,
  ];
  return {
    id,
    at,
    far: 420,
    build(kit) {
      const low = (t: number): number => y - 0.8 - 3.4 * (2 * t - 1) ** 2;
      const top = railway
        ? (t: number): number => y + 9 - 1.2 * (2 * t - 1) ** 4
        : (t: number): number => y + 1.5 + 3 * Math.sin(Math.PI * Math.abs(2 * t - 1) ** 1.4) ** 2;
      for (const side of [-1, 1]) {
        truss(kit, put, side * (wide / 2), long, [low, top], 18, 0.5);
        // The railing, and lamps on it.
        for (const h of [0.5, 1.1])
          kit
            .near("lineRed")
            .line(
              [put(side * (wide / 2 + 2.4), y + h, 0), put(side * (wide / 2 + 2.4), y + h, long)],
              0.05,
            );
        // Light on the steel and in the water below.
        for (let k = 1; k < 9; k++)
          kit
            .both("lineLampWarm")
            .lamp(put(side * (wide / 2 + 0.5), low(k / 9) + 0.2, (long * k) / 9), 0.14, 8);
      }
      // Cross girders below the road.
      for (let k = 0; k <= 18; k += 2)
        kit
          .near("steelRed")
          .bar(
            put(-wide / 2, y - 1.5, (long * k) / 18),
            put(wide / 2, y - 1.5, (long * k) / 18),
            0.35,
            0.8,
          );
      const yaw = Math.atan2(ax, az);
      for (const [side, on] of [
        [1, -1],
        [-1, long + 1],
      ] as const)
        house(kit, put(side * (wide / 2 + 4.4), y - 0.6, on), yaw, 4.4, -7, 6.6);
    },
  };
};

const { points } = readCourse(file);
const OVER_RIVER = points.filter((p) => p.x > 195 && p.x < 250 && p.z > -12 && p.z < 195);
/** The course's height where it is at z, a little less. */
const heightAt = (z: number): number => {
  const i = OVER_RIVER.findIndex((p) => p.z >= z);
  if (i <= 0) return OVER_RIVER.at(i)!.y - 0.08;
  const [a, b] = [OVER_RIVER[i - 1]!, OVER_RIVER[i]!];
  return a.y + ((b.y - a.y) * (z - a.z)) / (b.z - a.z) - 0.08;
};
/** Middle of the avenue's bridge, from north to south, as it lies on the map. */
const BENDS: readonly P2[] = [
  [240.6, 2], [239.8, 16], [234.6, 40], [229, 62], [226, 79], [221.5, 104], [217, 130], [212.5, 154], [208.5, 176], [206, 188],
]; // prettier-ignore
/** The same with a point every few metres, so that the road follows the course up and down. */
const AXIS: readonly P2[] = BENDS.flatMap((a, i) => {
  const b = BENDS[i + 1];
  if (!b) return [a];
  const n = Math.ceil((b[1] - a[1]) / 4);
  return Array.from({ length: n }, (_, k): P2 => [
    a[0] + ((b[0] - a[0]) * k) / n,
    a[1] + ((b[1] - a[1]) * k) / n,
  ]);
});
/** The point of the axis nearest to z. */
const near = (z: number): number =>
  AXIS.reduce((m, p, i) => (Math.abs(p[1] - z) < Math.abs(AXIS[m]![1] - z) ? i : m), 0);
const HALF = 14.6;

export const avenueBridge: Model = {
  id: "avenue-bridge",
  at: [217, 0, 128],
  far: 900,
  build(kit) {
    const at = (i: number, right: number, up: number): V3 => {
      const [a, b] = [AXIS[Math.max(0, i - 1)]!, AXIS[Math.min(AXIS.length - 1, i + 1)]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [x, z] = AXIS[i]!;
      const [ax, az] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      return [x - 217 - az * right, heightAt(z + ax * right) + up, z - 128 + ax * right];
    };
    const [road, stone, steel] = [kit.both("asphalt"), kit.near("granite"), kit.near("steelRed")];
    for (let i = 0; i < AXIS.length - 1; i++) {
      const strip = (l: number, r: number, up: number, shape = road): void =>
        shape.facing([at(i, l, up), at(i, r, up), at(i + 1, r, up), at(i + 1, l, up)], [0, 1, 0]);
      strip(-11.9, 12.2, 0);
      kit.both("concrete").bar(at(i, 0, -0.7), at(i + 1, 0, -0.7), HALF * 2, 1.2);
      for (const [l, r] of [
        [-HALF, -11.9],
        [12.2, HALF],
      ] as const) {
        strip(l, r, 0.17, stone);
        const edge = l < 0 ? r : l;
        stone.facing(
          [at(i, edge, 0), at(i, edge, 0.17), at(i + 1, edge, 0.17), at(i + 1, edge, 0)],
          [l < 0 ? 1 : -1, 0, 0],
        );
      }
      if (i === AXIS.length - 2) continue;
      for (const s of [-1, 1]) {
        // An iron railing between posts, a lamp with three globes on every second one.
        steel.bar(at(i, s * HALF, 0), at(i + 1, s * HALF, 0), 0.4, 0.9);
        steel.bar(at(i, s * HALF, 1.25), at(i + 1, s * HALF, 1.25), 0.16, 0.12);
        const [a, b] = [at(i, s * HALF, 0.45), at(i + 1, s * HALF, 0.45)];
        const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.6);
        const mix = (t: number, up: number): V3 => [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t + up,
          a[2] + (b[2] - a[2]) * t,
        ];
        for (let k = 0; k < n; k++)
          kit.near("lineRed").line([mix(k / n, 0), mix(k / n, 0.8)], 0.025, k % 2 ? 0.6 : 2.4);
        for (const t of [0.05, 0.55]) {
          steel.bar(mix(t, -0.5), mix(t, 1.1), 0.5);
          kit.near("lineDark").line([mix(t, 1), mix(t, 4.6)], 0.09);
          for (const [d, h] of [
            [0, 4.9],
            [-0.55, 4.3],
            [0.55, 4.3],
          ] as const) {
            const [x, y, z] = mix(t, h);
            kit.near("lampWarm").lathe(
              [x, y - 0.24, z + d],
              [
                [0, 0.02],
                [0.08, 0.17],
                [0.24, 0.24],
                [0.4, 0.17],
                [0.48, 0.02],
              ],
              8,
            );
          }
          kit.both("lineLampWarm").lamp(mix(t, 4.9), 0.2);
        }
      }
    }
    // Arched trusses under both edges, from quay to quay; a red wash of light on them.
    const [from, to] = [near(79), near(176)];
    const line = AXIS.slice(from, to + 1);
    const long = line.at(-1)![1] - line[0]![1];
    const put: Put = (right, up, on) => {
      const z = line[0]![1] + on;
      const k = Math.max(
        1,
        line.findIndex((p) => p[1] >= z - 1e-6),
      );
      const [a, b] = [line[k - 1]!, line[k]!];
      const t = (z - a[1]) / (b[1] - a[1]);
      return [a[0] + (b[0] - a[0]) * t - 217 + right, up, z - 128];
    };
    const top = (t: number): number => heightAt(line[0]![1] + t * long) - 0.9;
    const low = (t: number): number => 5.8 - 4.6 * (2 * t - 1) ** 2;
    for (const s of [-1, 0, 1]) truss(kit, put, s * (HALF - 0.6), long, [low, top], 24, 0.5);
    for (const s of [-1, 1])
      for (let k = 1; k < 12; k++)
        kit
          .both("lineLampWarm")
          .lamp(put(s * (HALF + 0.1), low(k / 12) + 0.3, (long * k) / 12), 0.16, 8);
    for (const [i, s] of [
      [near(79), -1],
      [near(79), 1],
      [near(176), -1],
      [near(176), 1],
    ] as const) {
      const [x, y, z] = at(i, s * (HALF + 3.9), 0);
      house(kit, [x, y, z], 0.18, 6.6, -9, 11.5);
    }
  },
};
export const BRIDGES: readonly Model[] = [avenueBridge, ...SPANS.map(span)];
