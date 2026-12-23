/**
 * Roosevelt Island Tramway, 1976: two red cabins on their own ropes, from Second Avenue over three steel towers to the island, along the
 * north side of the Queensboro Bridge.
 */
import type { Engine } from "@vektor/engine";
import type { Part } from "../game";
import type { Model } from "./kit/model";
import { type P2, rect, Shape, type V3 } from "./kit/shape";
import { type StuffName, STUFFS } from "./kit/stuffs";
import { braces } from "./steel-bridge";

/** Middle of the way; the model's axes are those of the world. */
const AT: V3 = [914, 0, -3249];
const local = ([x, z]: P2): P2 => [x - AT[0], z - AT[2]];
const from = local([487, -3465]);
const to = local([1341, -3033]);
const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
/** Along the way, and to its side. */
const u: P2 = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
const v: P2 = [u[1], -u[0]];
const YAW = Math.atan2(u[0], u[1]);
const point = (t: number, y: number, off = 0): V3 => [
  from[0] + (to[0] - from[0]) * t + v[0] * off,
  y,
  from[1] + (to[1] - from[1]) * t + v[1] * off,
];

/** Where the ropes rest: how far along, how high, and how much they sag before it. */
const RESTS = [
  [0, 36, 0],
  [0.38, 76, 4],
  [0.85, 74, 13],
  [0.93, 56, 1],
  [1, 19, 1],
] as const;
/** Height of the ropes. */
function rope(t: number): number {
  let i = 1;
  while (i < RESTS.length - 1 && t > RESTS[i]![0]) i++;
  const a = RESTS[i - 1]!;
  const b = RESTS[i]!;
  const q = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * q - 4 * b[2] * q * (1 - q);
}
/** Each cabin's way lies this far to the side. */
const SIDE = 6.6;

/** The two stations as the map had them: outline, ground, roof over it and floor of the platform. */
const STATIONS = [
  {
    outline: [
      [483.9, -3479.9],
      [500.8, -3470.8],
      [490.9, -3452.8],
      [474, -3461.9],
    ],
    ground: 18.8,
    high: 19.6,
    floor: 9,
  },
  {
    outline: [
      [1334.5, -3049.3],
      [1359.1, -3036.9],
      [1350.4, -3019.5],
      [1323.9, -3028.5],
    ],
    ground: 6,
    high: 16.1,
    floor: 5,
  },
] as const;

export const rooseveltTram: Model = {
  id: "roosevelt-tram",
  marks: [44],
  at: AT,
  build(kit) {
    for (const s of STATIONS) {
      const outline = s.outline.map((p) => local(p));
      const floor = s.ground + s.floor;
      const roof = s.ground + s.high;
      kit.both("concrete").walls(outline, { from: -3, to: floor });
      kit.near("steelDark").bars(
        [...outline, outline[0]!].map(([x, z]): V3 => [x, floor + 1.1, z]),
        0.15,
      );
      for (const [x, z] of outline)
        kit.both("steelDark").walls(rect(x, z, 1, 1), { from: floor, to: roof - 1.2, top: false });
      kit.both("red").walls(outline, { from: roof - 1.2, to: roof, bottom: true });
      const [x, z] = outline.reduce((sum, p) => [sum[0]! + p[0] / 4, sum[1]! + p[1] / 4], [0, 0]);
      kit.both("lampWarm").box([x!, roof - 1.5, z!], [6, 0.3, 6]);
    }

    for (const [t, y] of RESTS.slice(1, -1)) tower(t, y);
    function tower(t: number, high: number): void {
      const [x, , z] = point(t, 0);
      const half = (y: number): number => 8 - (4.6 * (y + 4)) / (high + 4);
      const leg = (side: number, back: number, y: number): V3 =>
        point(t + (back * half(y) * 0.6) / long, y, side * half(y));
      for (const side of [-1, 1])
        for (const back of [-1, 1]) {
          kit.both("steelPale").bar(leg(side, back, -4), leg(side, back, high - 1.5), 0.9, 0.9);
          kit.solid(leg(side, back, -4), leg(side, back, high - 1.5), 1.2);
        }
      for (const back of [-1, 1])
        braces(
          kit.near("linePale"),
          (y) => leg(-1, back, y),
          (y) => leg(1, back, y),
          [2, high - 2],
          7,
          0.22,
        );
      for (const side of [-1, 1])
        braces(
          kit.near("linePale"),
          (y) => leg(side, -1, y),
          (y) => leg(side, 1, y),
          [2, high - 2],
          7,
          0.18,
        );
      // The crosshead with the saddles.
      kit
        .both("steelPale")
        .place([x, 0, z], YAW)
        .box([0, high - 1.4, 0], [16, 1.6, 4.4]);
      kit.both("steelPale").place();
      for (const side of [-SIDE, SIDE])
        for (const dx of [-0.8, 0.8])
          kit
            .near("steelDark")
            .bar(
              point(t - 3 / long, high - 0.5, side + dx),
              point(t + 3 / long, high - 0.5, side + dx),
              0.4,
              0.5,
            );
      kit.both("lineLampRed").lamp([x, high + 1, z], 0.5);
      kit.solid(point(t, high - 1.4, -8), point(t, high - 1.4, 8), 4, 2);
    }

    const ts = [
      0,
      ...RESTS.slice(1).flatMap(([t], i) => {
        const a = RESTS[i]![0];
        const n = Math.max(2, Math.ceil(((t - a) * long) / 24));
        return Array.from({ length: n }, (_, k) => a + ((t - a) * (k + 1)) / n);
      }),
    ];
    for (const side of [-SIDE, SIDE]) {
      for (const dx of [-0.8, 0.8]) {
        const path = ts.map((t) => point(t, rope(t), side + dx));
        kit.near("lineDark").line(path, 0.07);
        if (dx > 0)
          kit.far("lineDark").line(
            path.filter((_, i) => i % 3 === 0 || i === path.length - 1),
            0.12,
          );
      }
      for (let i = 1; i < RESTS.length; i++) {
        const [a, b] = [RESTS[i - 1]![0], RESTS[i]![0]];
        const mid = (a + b) / 2;
        for (const [p, q] of [
          [a, mid],
          [mid, b],
        ])
          if (b - a > 0.2) kit.solid(point(p!, rope(p!), side), point(q!, rope(q!), side), 2, 1);
        if (b - a <= 0.2) kit.solid(point(a, rope(a), side), point(b, rope(b), side), 2, 1);
      }
    }
  },
  live: cabins,
};

/** A rectangle with cut corners, half sizes. */
const ring = (w: number, d: number, c: number): P2[] => [
  [w, d - c],
  [w - c, d],
  [c - w, d],
  [-w, d - c],
  [-w, c - d],
  [c - w, -d],
  [w - c, -d],
  [w, c - d],
];

/** A cabin hung from its carriage, which is where its axes begin: length along z. */
function cabin(): [StuffName, Shape][] {
  const red = new Shape();
  const glass = new Shape();
  const dark = new Shape();
  // Skirt, window band, roof.
  red.walls(ring(1.6, 3.2, 0.7), {
    from: -8.6,
    to: -8,
    into: ring(1.9, 3.5, 0.8),
    bottom: true,
    top: false,
  });
  red.walls(ring(1.9, 3.5, 0.8), { from: -8, to: -7 });
  glass.walls(ring(1.82, 3.42, 0.75), { from: -7, to: -5.6, top: false });
  for (const [x, z] of ring(1.84, 3.44, 0.76))
    red.walls(rect(x, z, 0.2, 0.2), { from: -7, to: -5.6, top: false });
  red.walls(ring(1.9, 3.5, 0.8), { from: -5.6, to: -5.1, bottom: true, top: false });
  red.walls(ring(1.9, 3.5, 0.8), { from: -5.1, to: -4.7, into: ring(1.4, 3, 0.7) });
  for (const z of [-2, 2]) dark.bar([0, -4.8, z], [0, -0.6, z * 0.4], 0.22, 0.3);
  dark.box([0, -0.4, 0], [2.2, 0.6, 3]);
  return [
    ["red", red],
    ["lampWindow", glass],
    ["black", dark],
  ];
}

/** Seconds for one way and back. */
const ROUND = 300;

function cabins(engine: Engine, place: (local: V3) => V3): Part {
  const transforms = engine.createTransforms(2);
  const instances = new Uint32Array([0, 1]);
  for (const [name, shape] of cabin()) {
    const { surface: _, repeat: __, ...stuff } = STUFFS[name] as (typeof STUFFS)[StuffName];
    engine.addBatch({
      mesh: engine.addMesh(shape.build()),
      material: engine.addMaterial({ ...stuff, layer: -1 }),
      transforms,
      instances,
    });
  }
  const origin = place([0, 0, 0]);
  const [s, c] = [Math.sin(YAW), Math.cos(YAW)];
  const matrices = new Float32Array(32);
  for (let k = 0; k < 2; k++)
    matrices.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1], k * 16);
  return {
    update(_dt, time) {
      // Waits at each end; the two pass one another over the river.
      const phase = (time / ROUND + 0.23) % 1;
      const run = Math.min(1, Math.max(0, (phase < 0.5 ? phase - 0.05 : 0.95 - phase) / 0.4));
      for (let k = 0; k < 2; k++) {
        const t = 0.012 + 0.976 * (k === 0 ? run : 1 - run);
        const side = k === 0 ? -SIDE : SIDE;
        matrices[k * 16 + 12] = origin[0] + from[0] + (to[0] - from[0]) * t + v[0] * side;
        matrices[k * 16 + 13] = rope(t);
        matrices[k * 16 + 14] = origin[2] + from[1] + (to[1] - from[1]) * t + v[1] * side;
      }
      transforms.write(matrices);
    },
  };
}
