/**
 * Grand Central Terminal, 1913. A limestone head house on a base of granite: to 42nd Street three great arched windows between paired
 * columns, and over them the clock with Mercury; behind, the green roof of the concourse. Floodlit at night.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type Outline, type P2, rect, type V3 } from "./kit/shape";

const CORNICE = 30;
/** Half widths and depths of the walls. */
const [X, Z] = [58.4, 48.8];

/** The footprint, grown by `by`; the corner to the south-west is rounded off. */
const plan = (by: number): P2[] => [
  [-X - by, -Z - by],
  [X - 1 + by, -Z - by],
  [X + 1.2 + by, -Z + 2.2 - by],
  [X + by, Z + 2.9 + by],
  [-X - 1 - by, Z + 2.9 + by],
];

/** Point of a front: along it, up, and before the wall. */
type Put = (a: number, y: number, out: number) => V3;

/** A wall with three great arches, their windows behind it and the bars of the windows. */
function arches(kit: Kit, put: Put, wide: number, w: number, spring: number, lit: boolean): void {
  const drawing: P2[] = [
    [-wide, 6],
    [wide, 6],
    [wide, CORNICE - 2],
    [-wide, CORNICE - 2],
  ];
  const at = put(0, 0, 0.8);
  const u: V3 = [put(1, 0, 0)[0] - put(0, 0, 0)[0], 0, put(1, 0, 0)[2] - put(0, 0, 0)[2]];
  const centres = [-1, 0, 1].map((i) => i * (w + 6));
  const holes = (steps: number): Outline[] =>
    centres.map((c) => arch(c, 9, w, spring, spring + w / 2, steps));
  const stone = lit ? "floodStoneMid" : "limestone";
  kit.near(stone).plate(drawing, holes(8), at, u, [0, 1, 0], 1.6);
  kit
    .far(stone)
    .face([
      put(-wide, 6, 1.6),
      put(wide, 6, 1.6),
      put(wide, CORNICE - 2, 1.6),
      put(-wide, CORNICE - 2, 1.6),
    ]);
  for (const c of centres) {
    const hole = arch(c, 9, w + 0.6, spring, spring + w / 2 + 0.3, 8);
    kit.near("warmWindow").face(hole.map(([a, y]) => put(a, y, 0.1)));
    kit
      .far("warmWindow")
      .face(arch(c, 9, w, spring, spring + w / 2, 2).map(([a, y]) => put(a, y, 1.65)));
    // Stone mullions and transoms.
    for (const x of [-w / 4, 0, w / 4]) {
      const high = spring + Math.sqrt(1 - ((2 * x) / w) ** 2) * (w / 2);
      kit.near("lineDark").line([put(c + x, 9, 0.4), put(c + x, high, 0.4)], 0.16);
    }
    for (const y of [13.5, 18, spring])
      kit.near("lineDark").line([put(c - w / 2, y, 0.4), put(c + w / 2, y, 0.4)], 0.16);
    const half = arch(c, spring, w * 0.55, spring, spring + w * 0.275, 6).slice(1, -1);
    kit.near("lineDark").line(
      half.map(([a, y]) => put(a, y, 0.4)),
      0.16,
    );
  }
}

/** A round column on its pedestal. */
function column(kit: Kit, [x, z]: P2): void {
  const stone = kit.near("floodStoneMid");
  stone.walls(rect(x, z, 2.4, 2.4), { from: 6, to: 9.5 });
  stone.lathe(
    [x, 0, z],
    [
      [9.5, 1.2],
      [10.3, 0.95],
      [25.6, 0.8],
      [26.3, 1.15],
    ],
    10,
  );
  stone.walls(rect(x, z, 2.4, 2.4), { from: 26.3, to: 27, bottom: true });
}

/** Mercury with spread wings over the clock, Hercules and Minerva at rest beside it. */
function sculpture(kit: Kit): void {
  const z = -Z - 1.2;
  const stone = kit.both("floodStoneMid");
  stone.walls(rect(0, z + 1, 20, 3.6), { from: CORNICE + 3, to: CORNICE + 5 });
  stone.walls(rect(0, z + 1, 8, 2.6), { from: CORNICE + 5, to: 39 });
  for (const s of [-1, 1]) {
    stone.lathe(
      [s * 7, 0, z + 0.6],
      [
        [35, 2],
        [36.6, 1.5],
        [38, 0.8],
        [39.4, 0.9],
        [40.4, 0.1],
      ],
      7,
    );
    stone.bar([s * 7, 36, z], [s * 3.6, 37.4, z], 1.4, 1.4, true);
  }
  stone.lathe(
    [0, 0, z + 0.8],
    [
      [39, 1],
      [41.5, 0.7],
      [43.8, 1.1],
      [44.6, 0.45],
      [45.8, 0.55],
      [46.4, 0.05],
    ],
    7,
  );
  for (const s of [-1, 1]) {
    stone.facing(
      [
        [0, 43.8, z + 1.2],
        [s * 5.5, 45.6, z + 1.2],
        [s * 4.2, 42.6, z + 1.2],
        [0, 41.8, z + 1.2],
      ],
      [0, 0, -1],
    );
    stone.facing(
      [
        [0, 43.8, z + 1.25],
        [s * 5.5, 45.6, z + 1.25],
        [s * 4.2, 42.6, z + 1.25],
        [0, 41.8, z + 1.25],
      ],
      [0, 0, 1],
    );
  }
  // The clock, four metres across.
  const face = (r: number, out: number): V3[] =>
    circle(0, 37, r, 16).map(([x, y]) => [x, y, z - out]);
  kit.near("copper").face(face(2.7, 0.35).toReversed());
  kit.near("lampWarm").face(face(2.1, 0.45).toReversed());
  kit.near("lineDark").line(
    [
      [0, 38.6, z - 0.55],
      [0, 37, z - 0.55],
      [1.1, 36.4, z - 0.55],
    ],
    0.13,
  );
}

/** The roof of the concourse: a long ridge with sloping sides, its ends with great windows. */
function roofs(kit: Kit): void {
  for (const level of ["near", "far"] as const) {
    const copper = kit[level]("copper");
    copper.walls(plan(-0.4), { from: CORNICE, to: CORNICE + 3.4, into: plan(-5), top: false });
  }
  kit.both("roof").flat(plan(-5), CORNICE + 3.4);
  const copper = kit.both("copper");
  const [a, z0, z1] = [42, -24, 18];
  const mid = (z0 + z1) / 2;
  const eave = 37;
  kit.both("limestone").walls(rect(0, mid, a * 2, z1 - z0), {
    from: CORNICE + 3,
    to: eave,
    top: false,
  });
  const ridge = 45;
  for (const [z, s] of [
    [z0, -1],
    [z1, 1],
  ] as const)
    copper.facing(
      [
        [-a - 0.6, eave, z + s * 0.8],
        [a + 0.6, eave, z + s * 0.8],
        [a + 0.6, ridge, mid + s * 6],
        [-a - 0.6, ridge, mid + s * 6],
      ],
      [0, 1, s],
    );
  copper.facing(
    [
      [-a - 0.6, ridge, mid - 6],
      [a + 0.6, ridge, mid - 6],
      [a + 0.6, ridge, mid + 6],
      [-a - 0.6, ridge, mid + 6],
    ],
    [0, 1, 0],
  );
  for (const s of [-1, 1]) {
    const gable: V3[] = [
      [s * a, eave, z0],
      [s * a, eave, z1],
      [s * a, ridge, mid + 6],
      [s * a, ridge, mid - 6],
    ];
    kit.both("limestone").facing(gable, [s, 0, 0]);
    const window = arch(0, 33.8, 20, 34.5, 43, 6).map(([z, y]): V3 => [s * (a + 0.15), y, mid + z]);
    kit.both("warmWindow").facing(window, [s, 0, 0]);
  }
  // Skylights along the flat roof to the north.
  for (const x of [-36, -18, 0, 18, 36]) {
    const glass = kit.near("glass");
    glass.walls(rect(x, 34, 11, 18), {
      from: CORNICE + 3.4,
      to: CORNICE + 6,
      into: rect(x, 34, 3, 16),
    });
  }
}

const south: Put = (a, y, out) => [-a, y, -Z - out];
const east: Put = (a, y, out) => [-X - out, y, a];
const west: Put = (a, y, out) => [X + out, y, -a];

function fronts(kit: Kit): void {
  // `facing` of the plate's drawing: along x of the south front it runs the other way.
  arches(kit, (a, y, out) => south(-a, y, out), 29, 11, 22, true);
  arches(kit, east, 25, 8.5, 22, false);
  arches(kit, west, 25, 8.5, 22, false);
  for (const x of [6.9, 10.1, 23.9, 27.1]) for (const s of [-1, 1]) column(kit, [s * x, -Z - 2.9]);
  // The end pavilions of the south front.
  for (const s of [-1, 1]) {
    kit.both("floodStoneMid").walls(rect(s * 44, -Z - 0.4, 29, 1.6), { from: 6, to: CORNICE - 2 });
    kit.far("floodStoneMid").walls(rect(s * 17, -Z - 2.6, 24, 2), { from: 27, to: CORNICE });
    for (const [y, high] of [
      [9, 6],
      [18, 4],
      [24, 2.6],
    ] as const)
      for (const x of [36, 44, 52])
        kit.near("glass").face([
          [s * x + 1.8, y, -Z - 1.3],
          [s * x - 1.8, y, -Z - 1.3],
          [s * x - 1.8, y + high, -Z - 1.3],
          [s * x + 1.8, y + high, -Z - 1.3],
        ]);
  }
  // Windows beside the arches of the long sides, and over the whole north front.
  for (const [y, high] of [
    [9, 5],
    [17, 4],
    [23, 3],
  ] as const) {
    for (const put of [east, west])
      for (const a of [-44, -37, -30, 30, 37, 44])
        kit
          .near("glass")
          .face([
            put(a - 1.6, y, 0.15),
            put(a + 1.6, y, 0.15),
            put(a + 1.6, y + high, 0.15),
            put(a - 1.6, y + high, 0.15),
          ]);
    for (let x = -52; x <= 52; x += 8)
      kit.near("glass").face([
        [x - 1.7, y, Z + 3.05],
        [x + 1.7, y, Z + 3.05],
        [x + 1.7, y + high, Z + 3.05],
        [x - 1.7, y + high, Z + 3.05],
      ]);
  }
}

export const grandCentral: Model = {
  id: "grand-central",
  marks: [28],
  at: [-614, 16.6, -2515],
  bearing: 209,
  build(kit) {
    kit.both("granite").walls(plan(0.9), { from: -3, to: 6 });
    kit.both("limestone").walls(plan(0), { from: 6, to: CORNICE, top: false });
    // Cornice and attic.
    kit.near("limestone").walls(plan(2.2), { from: CORNICE - 2, to: CORNICE, bottom: true });
    kit.both("roof").flat(plan(0), CORNICE);
    kit.near("limestone").walls(rect(0, -Z + 0.6, 62, 4), { from: CORNICE, to: CORNICE + 3 });
    kit.near("floodStoneMid").walls(rect(0, -Z - 2, 62, 3), {
      from: 27,
      to: CORNICE + 0.3,
      bottom: true,
    });
    fronts(kit);
    roofs(kit);
    sculpture(kit);
  },
};
