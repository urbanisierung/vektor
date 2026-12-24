/**
 * Coney Island. The Wonder Wheel, 1920: 46 m, 24 cars, 16 of which roll on rails between two rims. The Cyclone, 1927: a wooden coaster
 * 26 m high, its red track folded into six runs on white timber. The Parachute Jump: a red steel mushroom of 80 m.
 */
import type { Engine } from "@vektor/engine";
import type { Part } from "../game";
import { ERASE, type Kit, type Model, yawOf } from "./kit/model";
import { circle, rank, rect, Shape, type V3 } from "./kit/shape";
import { type StuffName, STUFFS } from "./kit/stuffs";

const HUB = 25;
const [OUTER, INNER] = [21, 13];
/** Half the distance between the wheel's two rims. */
const HALF = 1.3;
/** Seconds for one turn. */
const TURN = 90;
const WHEEL_BEARING = 5;

const around = (r: number, a: number, z = 0): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];

const ring = (shape: Shape, r: number, z: number, n: number, wide: number) => {
  for (let i = 0; i < n; i++)
    shape.bar(around(r, (i / n) * Math.PI * 2, z), around(r, ((i + 1) / n) * Math.PI * 2, z), wide);
};

/** The turning part, its axle along z through the origin. */
function wheel(): [StuffName, Shape][] {
  const [white, green, rails] = [new Shape(), new Shape(), new Shape(undefined, null, true)];
  const lamps = (["lineLamp", "lineLampRed", "lineLampGreen"] as const).map(
    (stuff) => [stuff, new Shape(undefined, null, true)] as const,
  );
  for (const z of [-HALF, HALF]) {
    ring(white, OUTER, z, 48, 0.45);
    ring(green, INNER, z, 32, 0.4);
    ring(white, 4, z, 16, 0.35);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      white.bar(around(0.8, a, z), around(OUTER, a, z), 0.28);
      // Lattice between the rims, and the curved rail of a rolling car.
      rails.line([around(INNER, a, z), around(OUTER, a + Math.PI / 16, z)], 0.1);
      rails.line([around(OUTER, a + Math.PI / 16, z), around(INNER, a + Math.PI / 8, z)], 0.1);
      rails.line(
        [0, 0.25, 0.5, 0.75, 1].map((t) =>
          around(INNER + (OUTER - INNER - 1) * t, a + Math.PI / 16 + t * t * 0.3, z),
        ),
        0.18,
      );
    }
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    white.bar(around(OUTER, a, -HALF), around(OUTER, a, HALF), 0.22);
  }
  green.bar([0, 0, -4.4], [0, 0, 4.4], 1.6, 1.6, true);
  // By night: lamps out along the spokes and around the rim.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (let k = 0; k < 12; k++)
      for (const z of [-HALF - 0.3, HALF + 0.3])
        lamps[i % 3]![1].lamp(around(3 + k * 1.55, a, z), 0.16, rank(k, 1.55));
  }
  for (let i = 0; i < 96; i++)
    for (const z of [-HALF - 0.3, HALF + 0.3])
      lamps[0]![1].lamp(around(OUTER + 0.3, (i / 96) * Math.PI * 2, z), 0.18, rank(i, 1.4));
  return [
    ["steelWhite", white],
    ["steelGreen", green],
    ["lineWhite", rails],
    ...lamps.map(([s, m]): [StuffName, Shape] => [s, m]),
  ];
}

/** A car that hangs from its pivot, which is where its axes begin. */
function car(colour: StuffName): [StuffName, Shape][] {
  const [body, glass] = [new Shape(), new Shape()];
  body.box([0, -2.55, 0], [2.6, 1.1, 1.9]);
  glass.box([0, -1.55, 0], [2.4, 0.9, 1.75], false);
  for (const [x, z] of rect(0, 0, 2.45, 1.8)) body.box([x, -1.55, z], [0.16, 0.9, 0.16], false);
  body.walls(rect(0, 0, 2.8, 2.1), {
    from: -1.1,
    to: -0.6,
    into: rect(0, 0, 1.6, 1.3),
    bottom: true,
  });
  body.bar([0, -0.6, 0], [0, 0.1, 0], 0.2);
  return [
    [colour, body],
    ["black", glass],
  ];
}

function turning(engine: Engine, place: (local: V3) => V3): Part {
  const transforms = engine.createTransforms(25);
  const add = (parts: [StuffName, Shape][], which: number[]) => {
    const instances = new Uint32Array(which);
    for (const [name, shape] of parts) {
      const { surface: _, repeat: __, ...stuff } = STUFFS[name] as (typeof STUFFS)[StuffName];
      engine.addBatch({
        mesh: engine.addMesh(shape.build()),
        material: engine.addMaterial({ ...stuff, layer: -1 }),
        transforms,
        instances,
      });
    }
  };
  add(wheel(), [0]);
  // Every third car is white, green, red.
  (["steelWhite", "steelGreen", "steelRed"] as const).forEach((colour, c) =>
    add(
      car(colour),
      Array.from({ length: 8 }, (_, i) => 1 + i * 3 + c),
    ),
  );
  const [x, y, z] = place([0, HUB, 0]);
  const [s, c] = [Math.sin(yawOf(WHEEL_BEARING)), Math.cos(yawOf(WHEEL_BEARING))];
  const matrices = new Float32Array(25 * 16);
  for (let k = 0; k < 25; k++)
    matrices.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1], k * 16);
  return {
    update(_dt, time) {
      const turned = ((time % TURN) / TURN) * Math.PI * 2;
      const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
      matrices[0] = c * cos;
      matrices[1] = sin;
      matrices[2] = -s * cos;
      matrices[4] = -c * sin;
      matrices[5] = cos;
      matrices[6] = s * sin;
      for (let i = 0; i < 24; i++) {
        // Eight hang from the outer rim; the others roll out as they come down.
        const a = turned + (i / 24) * Math.PI * 2;
        const r = i % 3 === 0 ? OUTER : INNER + (OUTER - INNER - 1) * (0.5 - 0.5 * Math.sin(a));
        const at = (i + 1) * 16;
        matrices[at + 12] = x + c * Math.cos(a) * r;
        matrices[at + 13] = y + Math.sin(a) * r;
        matrices[at + 14] = z - s * Math.cos(a) * r;
      }
      transforms.write(matrices);
    },
  };
}

export const wonderWheel: Model = {
  id: "wonder-wheel",
  marks: [48],
  at: [-771, 2.5, 17321],
  bearing: WHEEL_BEARING,
  build(kit) {
    for (const level of ["near", "far"] as const) {
      const [white, green] = [kit[level]("steelWhite"), kit[level]("steelGreen")];
      // Two trestles that carry the axle.
      for (const z of [-4, 4]) {
        for (const x of [-11, 11]) white.bar([x, 0, z * 1.5], [x * 0.06, HUB, z], 0.8, 0.8, true);
        green.bar([0, 0, z * 1.5], [0, HUB - 1, z], 0.6);
        for (const t of level === "near" ? [0.25, 0.5, 0.75] : [0.5]) {
          const [w, y, d] = [11 - 10.3 * t, HUB * t, z * (1.5 - 0.5 * t)];
          green.bar([-w, y, d], [w, y, d], 0.4);
          if (level === "near")
            for (const x of [-1, 1])
              kit.near("lineWhite").line(
                [
                  [x * w, y, d],
                  [0, y + HUB * 0.25, z * (1.375 - 0.5 * t)],
                ],
                0.15,
              );
        }
      }
      kit[level]("concrete").walls(rect(0, 0, 27, 15), { from: -3, to: 0.6 });
    }
    kit.solid([0, 0, 0], [0, 46, 0], 30, 7);
    kit.solid([-22, HUB, 0], [22, HUB, 0], 7, 28);
  },
  live: turning,
};

/** The coaster's track: x across, height, z along; from the station up the lift hill and six times over the lot. */
const TRACK: readonly V3[] = [
  [-19, 3, -68],
  [-19, 3, -48],
  [-19, 11, -15],
  [-19, 26, 52],
  [-19, 26, 68],
  [-15.5, 25.5, 76],
  [-12, 25, 69],
  [-12, 20, 54],
  [-12, 3, 28],
  [-12, 14, 4],
  [-12, 18, -12],
  [-12, 5, -36],
  [-12, 11, -55],
  [-12, 18, -69],
  [-8.5, 18, -76],
  [-5, 17, -69],
  [-5, 4, -44],
  [-5, 16, -16],
  [-5, 4, 12],
  [-5, 14, 42],
  [-5, 17, 69],
  [2, 18, 78],
  [9, 16, 69],
  [9, 5, 45],
  [9, 13, 18],
  [9, 4, -10],
  [9, 11, -42],
  [9, 12, -68],
  [5.5, 12, -75],
  [2, 11, -67],
  [2, 3, -40],
  [2, 10, -10],
  [2, 3, 20],
  [2, 9, 46],
  [2, 9, 69],
  [9, 9, 76],
  [16, 8, 68],
  [16, 3, 40],
  [16, 8, 10],
  [16, 3, -20],
  [16, 6, -50],
  [16, 5, -69],
  [8, 4, -78],
  [-10, 3, -79],
];

/** Points every `step` metres or less on a smooth loop through the track's points. */
function loop(step: number): V3[] {
  const out: V3[] = [];
  const n = TRACK.length;
  TRACK.forEach((b, i) => {
    const [a, c, d] = [TRACK[(i + n - 1) % n]!, TRACK[(i + 1) % n]!, TRACK[(i + 2) % n]!];
    const pieces = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / step);
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const at = (j: 0 | 1 | 2) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at(0), Math.max(2.5, at(1)), at(2)]);
    }
  });
  return out;
}

/** `side` metres to the right of the track at p, which goes on to q, and `y` above it. */
function beside(p: V3, q: V3, side: number, y: number): V3 {
  const long = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
  return [p[0] - ((q[2] - p[2]) / long) * side, p[1] + y, p[2] + ((q[0] - p[0]) / long) * side];
}

/** Where a post stands under the track from `from` to `to`, at height `y`. */
function post(from: V3, to: V3, x: number, y: number): V3 {
  const v = beside(from, to, x * 1.1, 0);
  return [v[0], y, v[2]];
}

function track(kit: Kit): void {
  const path = loop(4);
  const wood = kit.near("lineWhite");
  path.forEach((p, i) => {
    const [q, r] = [path[(i + 1) % path.length]!, path[(i + 2) % path.length]!];
    kit.near("steelRed").bar(p, q, 2.6, 0.3);
    for (const x of [-0.75, 0.75])
      kit.near("steelRed").bar(beside(p, q, x, 0.35), beside(q, r, x, 0.35), 0.4, 0.4);
    for (const x of [-1.35, 1.35]) {
      wood.line([beside(p, q, x, 1.2), beside(q, r, x, 1.2)], 0.09);
      // The bent under this point, and the braces to the next.
      wood.line([post(p, q, x, -1), post(p, q, x, p[1])], 0.16, rank(i, 4));
      for (let y = 0; y < Math.min(p[1], q[1]) - 1; y += 5) {
        wood.line(
          [post(p, q, x, y + 4), post(q, r, x, y + 4)].map((v): V3 => [
            v[0],
            Math.min(v[1], p[1], q[1]),
            v[2],
          ]),
          0.1,
        );
        if (i % 2 === 0) wood.line([post(p, q, x, y), post(q, r, x, Math.min(y + 4, q[1]))], 0.08);
      }
    }
    for (let y = 4; y < p[1] - 1; y += 5)
      wood.line([beside(p, q, -1.5, y - p[1]), beside(p, q, 1.5, y - p[1])], 0.1);
    if (i % 3 === 0) kit.both("lineLampWarm").lamp(beside(p, q, 1.4, 1.5), 0.16, rank(i / 3, 12));
  });
  const coarse = loop(30);
  coarse.forEach((p, i) => {
    const q = coarse[(i + 1) % coarse.length]!;
    kit.far("steelRed").bar(p, q, 2.6, 0.6);
    kit.far("lineWhite").line([[p[0], -1, p[2]], p], 0.6);
    kit.far("lineWhite").line(
      [
        [p[0], p[1] / 2, p[2]],
        [q[0], q[1] / 2, q[2]],
      ],
      0.3,
    );
  });
  const long = loop(24);
  long.forEach((p, i) => {
    const q = long[(i + 1) % long.length]!;
    const high = Math.max(p[1], q[1]) + 1;
    kit.solid([p[0], high / 2, p[2]], [q[0], high / 2, q[2]], 3, high);
  });
}

export const cyclone: Model = {
  id: "cyclone",
  marks: [49],
  at: [-640, 2.5, 17254],
  bearing: 5,
  build(kit) {
    track(kit);
    // The station by the street, under a red roof, and the ground of the lot.
    for (const level of ["near", "far"] as const) {
      kit[level]("white").walls(rect(-19, -58, 8, 24), { from: -3, to: 2.6 });
      for (const x of [-22.6, -15.4])
        for (const z of [-69, -58, -47])
          kit[level]("steelWhite").bar([x, 2.6, z], [x, 6.6, z], 0.3);
      kit[level]("red").walls(rect(-19, -58, 9, 25), {
        from: 6.6,
        to: 8.4,
        into: rect(-19, -58, 1, 24),
        bottom: true,
      });
    }
  },
};

/** The jump's shaft: height and radius of its six legs. */
const SHAFT = [
  [0, 8.5],
  [7, 5.8],
  [18, 4.3],
  [40, 3.3],
  [66, 2.8],
  [74, 2.4],
] as const;
const radius = (y: number): number => {
  const i = Math.max(
    1,
    SHAFT.findIndex(([h]) => h >= y),
  );
  const [[a, r], [b, s]] = [SHAFT[i - 1]!, SHAFT[i]!];
  return r + ((s - r) * (y - a)) / (b - a);
};

const leg = (i: number, y: number): V3 => {
  const a = (i / 6) * Math.PI * 2;
  return [Math.cos(a) * radius(y), y, Math.sin(a) * radius(y)];
};

function jump(kit: Kit, level: "near" | "far"): void {
  const near = level === "near";
  const steel = kit[level]("steelRed");
  const thin = kit[level]("lineRed");
  const bays = [0, 3.5, 7, 12, 18, 23, 28, 33, 38, 43, 48, 53, 58, 63, 68, 74];
  for (let i = 0; i < 6; i++) {
    steel.bars(
      SHAFT.map(([y]) => leg(i, y)),
      0.55,
    );
    if (!near) continue;
    bays.slice(1).forEach((y, k) => {
      thin.line([leg(i, bays[k]!), leg(i + 1, y)], 0.12);
      thin.line([leg(i + 1, bays[k]!), leg(i, y)], 0.12);
      steel.bar(leg(i, y), leg(i + 1, y), 0.22);
      kit
        .near("lineLamp")
        .lamp(
          leg(i, y - 1.5).map((v, j) => (j === 1 ? v : v * 1.12)) as unknown as V3,
          0.22,
          rank(k, 5),
        );
    });
  }
  // Twelve arms that reach out at the top, each with the hoop of a parachute.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const at = (r: number, y: number, turn = 0): V3 => [
      Math.cos(a + turn) * r,
      y,
      Math.sin(a + turn) * r,
    ];
    const upper = [at(2.4, 75.5), at(8, 75), at(14.5, 72.5)];
    steel.bars(upper, 0.4);
    steel.bars([at(radius(65), 65), at(7, 70.5), at(14.5, 72.5)], 0.35);
    steel.bar(upper[2]!, at(14.5, 72.5, Math.PI / 6), 0.3);
    if (!near) continue;
    steel.bar(at(8, 75), at(8, 75, Math.PI / 6), 0.25);
    thin.line([at(8, 75), at(7, 70.5), at(radius(74), 74)], 0.14);
    thin.line([at(2.4, 75.5), at(7, 70.5)], 0.12);
    thin.line([at(8, 75), at(11, 71.6)], 0.12);
    thin.line([at(2.4, 80), at(14.5, 72.5)], 0.08);
    const hoop = Array.from({ length: 9 }, (_, k): V3 => {
      const b = (k / 8) * Math.PI * 2;
      const [x, y, z] = at(14.5, 70.2);
      return [x + Math.cos(b) * 1.7, y, z + Math.sin(b) * 1.7];
    });
    thin.line(hoop, 0.14);
    for (const k of [0, 2, 4, 6]) thin.line([upper[2]!, hoop[k]!], 0.06);
    for (const [r, y] of [
      [5, 75.6],
      [8, 75.4],
      [11, 74.2],
      [14.8, 72.8],
    ] as const)
      kit.near(i % 2 ? "lineLampBlue" : "lineLampRed").lamp(at(r, y), 0.3);
  }
  steel.bar([0, 74, 0], [0, 80, 0], 0.6, 0.6, true);
  if (!near)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      kit
        .far(i % 2 ? "lineLampBlue" : "lineLampRed")
        .lamp([Math.cos(a) * 14.5, 73, Math.sin(a) * 14.5], 0.7);
    }
  kit[level]("concrete").walls(circle(0, 0, 10, 6), { from: -3, to: 1.6 });
}

export const parachuteJump: Model = {
  id: "parachute-jump",
  marks: [59],
  at: [-1214.4, 2.2, 17437.4],
  build(kit) {
    jump(kit, "near");
    jump(kit, "far");
    // The map's block of the tower is left out of the sim: the lattice is what one touches.
    kit.solid([0, -4, 0], [0, 18, 0], 14, 14, ERASE);
    kit.solid([0, 18, 0], [0, 66, 0], 7);
    kit.solid([0, 66, 0], [0, 80, 0], 28);
  },
};
