/** Coal: the brick cathedral of power, its cooling tower, its chimney and its heap. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import {
  bench,
  chimney,
  circle,
  door,
  fence,
  figure,
  grown,
  hedge,
  lampPost,
  pitched,
  rect,
} from "../kit/parts";
import { sign } from "../kit/signs";
import { archWindow, roundWindow, wire } from "./power-parts";

/** The boiler house: middle, width, depth, eaves. */
const [BX, BZ, BW, BD, EAVE] = [1, 3, 17, 21, 24];
const RIDGE = 8;
const TOWER: V3 = [-26, 0, 3];
/** Height and radius of the cooling tower's shell, from the legs up: a hyperbola with its waist high. */
const SHELL = [
  [4, 11.2],
  [9, 9.6],
  [15, 8.1],
  [21, 7.1],
  [27, 6.8],
  [32, 7.1],
  [37, 7.9],
] as const;
const CHIMNEY: V3 = [17.5, 0, 14];
const HEAP: V3 = [31, 0, 6];

export const coalPlant: Model = {
  item: "coal-plant",
  high: 52,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(2, -13, 30, 13) },
    { kind: "paved", ring: rect(-26, 3, 27, 27) },
    { kind: "rail", ring: rect(26, 5, 27, 27) },
    { kind: "rail", ring: rect(24, -13, 31, 5) },
    { kind: "sand", ring: rect(3, 14, 22, 11) },
  ],
  trees: [
    [-37.5, -16.5],
    [-20, -16],
    [-14.5, -13],
    [-37, 17.5],
    [-13, 17.5],
  ],
  build(kit) {
    boilerHouse(kit);
    turbineHall(kit);
    tower(kit);
    chimney(kit, CHIMNEY, 52, 2.1, "brick", "teal");
    kit.near("stone").lathe(
      CHIMNEY,
      [
        [2, 2.75],
        [2.5, 2.75],
        [2.7, 2.15],
      ],
      20,
    );
    kit.near("stone").lathe(
      CHIMNEY,
      [
        [50.6, 1.45],
        [51, 1.75],
        [51.6, 1.7],
        [52, 1.4],
      ],
      20,
    );
    heap(kit);
    conveyor(kit);
    rails(kit);
    laundry(kit);
    fence(
      kit,
      [
        [-12, 0, -19.5],
        [-39.5, 0, -19.5],
        [-39.5, 0, 19.5],
        [39.5, 0, 19.5],
        [39.5, 0, -19.5],
        [-5, 0, -19.5],
      ],
      1.8,
      "lineDark",
    );
    for (const x of [-12, -5]) {
      kit.near("brick").box([x, 1.3, -19.3], [0.9, 2.6, 0.9], false);
      kit.near("teal").box([x, 2.2, -19.3], [0.98, 0.25, 0.98], false);
      kit.near("stone").box([x, 2.75, -19.3], [1.2, 0.3, 1.2]);
      kit.near("lampWarm").box([x, 3.15, -19.3], [0.4, 0.45, 0.4]);
    }
    hedge(kit, [-38, -18.3], [-14, -18.3]);
    for (const x of [-10, 9]) lampPost(kit, [x, 0, -16.5]);
    bench(kit, { at: [-15.5, 0, -15] });
  },
  moving: [dozer(), ...sheets()],
  smoke: [
    { at: [CHIMNEY[0], 52.5, CHIMNEY[2]], kind: "smoke", rate: 6, up: 3 },
    { at: [TOWER[0] - 3, 36, TOWER[2]], kind: "steam", rate: 5, up: 2.5 },
    { at: [TOWER[0] + 3, 36, TOWER[2] + 2], kind: "steam", rate: 5, up: 3 },
    { at: [TOWER[0], 36, TOWER[2] - 3], kind: "steam", rate: 4, up: 2 },
  ],
  lamps: [
    { at: [BX, 6, -12], range: 22, color: [34, 22, 12] },
    { at: [26, 9, -6], range: 22, color: [28, 22, 14] },
  ],
};

/** A flat triangle and more for a gable, `dz` before the wall. */
const gableShape = (w: number, rise: number): P2[] => [
  [-w / 2, 0],
  [w / 2, 0],
  [0, rise],
];

function boilerHouse(kit: Kit): void {
  const out = rect(BX, BZ, BW, BD);
  kit.near("stone").walls(grown(out, 0.35), { from: 0, to: 1.6 });
  kit.near("brick").walls(out, { from: 1.6, to: EAVE, top: false });
  kit.far("brick").walls(out, { from: 0, to: EAVE, top: false });
  pitched(kit, [BX, BZ, BW, BD], { from: EAVE, high: RIDGE, roof: "slate", over: 0.5 });
  // Cornice with teeth, the teal band, a string course.
  kit
    .near("stone")
    .walls(grown(out, 0.45), { from: EAVE - 0.7, to: EAVE, top: false, bottom: true });
  kit.both("teal").walls(grown(out, 0.12), { from: EAVE - 2.2, to: EAVE - 1.2, top: false });
  kit.near("stone").walls(grown(out, 0.2), { from: 10.4, to: 10.9, bottom: true });
  const front = BZ - BD / 2;
  const back = BZ + BD / 2;
  for (let x = -7.8; x <= 7.9; x += 1.2)
    kit.fine("stone").box([BX + x, EAVE - 0.9, front - 0.25], [0.45, 0.45, 0.5]);
  // Pilasters with stone caps and pinnacles at the corners.
  for (const dx of [-BW / 2, -BW / 6, BW / 6, BW / 2])
    for (const z of [front, back]) {
      kit.near("brick").box([BX + dx, EAVE / 2, z], [1.2, EAVE, 0.9], false);
      kit.near("stone").box([BX + dx, 16, z], [1.35, 0.35, 1.05]);
    }
  for (const s of [-1, 1])
    for (let i = 0; i <= 4; i++) {
      const z = front + (i * BD) / 4;
      const x = BX + (s * BW) / 2;
      kit.near("brick").box([x, EAVE / 2, z], [0.9, EAVE, 1.1], false);
      kit.near("stone").box([x, 16, z], [1.05, 0.35, 1.25]);
      if (i === 0 || i === 4) {
        kit.near("stone").box([x, EAVE + 0.6, z], [1.4, 1.2, 1.4]);
        kit.near("copper").lathe(
          [x, EAVE + 1.2, z],
          [
            [0, 0.95],
            [0.2, 0.6],
            [2.8, 0.02],
          ],
          8,
        );
      }
    }
  // The great windows: three in front, the middle one highest, and two storeys down the sides.
  for (const [dx, high] of [
    [-5.65, 9.5],
    [0, 11.5],
    [5.65, 9.5],
  ] as const) {
    archWindow(kit, [BX + dx, 11.8, front], 3.3, high);
    archWindow(kit, [BX + dx, 11.8, back], 3.3, high, Math.PI, false);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const at: V3 = [BX + (s * BW) / 2, 12, front + ((i + 0.5) * BD) / 4];
      archWindow(kit, at, 2.4, 8.5, (s * -Math.PI) / 2, i % 2 === 0);
      if (s < 0) archWindow(kit, [at[0], 2.8, at[2]], 2.2, 5.8, Math.PI / 2, false);
    }
  // Gables: a stone coping, the rose, little finials.
  for (const [z, s] of [
    [front, -1],
    [back, 1],
  ] as const) {
    const foot: V3 = [BX, EAVE, z + s * 0.35];
    kit.near("brick").plate(gableShape(BW, RIDGE), [], foot, [1, 0, 0], [0, 1, 0], 0.5);
    for (const e of [-1, 1])
      kit
        .near("stone")
        .bar(
          [BX + (e * BW) / 2, EAVE + 0.1, foot[2]],
          [BX, EAVE + RIDGE + 0.2, foot[2]],
          0.7,
          0.45,
          true,
        );
    kit.near("copper").lathe(
      [BX, EAVE + RIDGE, foot[2]],
      [
        [0, 0.5],
        [0.3, 0.3],
        [2.4, 0.02],
      ],
      8,
    );
  }
  roundWindow(kit, [BX, EAVE + 3.1, front - 0.62], 2.1);
  // The portal: three arches deep, the company's name over it.
  for (const [i, wide, spring] of [
    [0, 5.2, 4.2],
    [1, 4.2, 4],
  ] as const) {
    const hole = arch(0, 0, wide, spring, spring + wide / 2, 8);
    kit
      .near(i ? "stone" : "brickPale")
      .plate(
        arch(0, -0.1, wide + 1.1, spring + 0.1, spring + wide / 2 + 0.55, 8),
        [hole],
        [BX, 0.3, front - 0.95 + i * 0.3],
        [1, 0, 0],
        [0, 1, 0],
        0.34,
      );
  }
  kit.near("teal").facing(
    arch(BX, 0.3, 4.2, 4, 6.1, 8).map(([x, y]): V3 => [x, y, front - 0.5]),
    [0, 0, -1],
  );
  door(
    kit,
    { at: [BX, 0, front - 0.6] },
    { wide: 2.4, high: 3.4, steps: 3, trim: "stone", leaf: "glassWarm" },
  );
  sign(kit.near("sign"), "sorry", [BX, 8.2, front - 0.55], 8.8, 2.2);
  kit.near("stone").box([BX, 9.4, front - 0.35], [9.4, 0.25, 0.6]);
  kit.near("stone").box([BX, 7, front - 0.35], [9.4, 0.25, 0.6]);
  for (const dx of [-5.8, 5.8]) archWindow(kit, [BX + dx, 2.4, front], 2.2, 5, 0, false);
  // A lantern on the ridge.
  kit.near("copper").box([BX, EAVE + RIDGE + 0.4, BZ + 2], [2.2, 1.4, 9]);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      kit
        .fine("glass")
        .box([BX + s * 1.12, EAVE + RIDGE + 0.55, BZ - 1.6 + i * 1.45], [0.06, 0.7, 0.9]);
  kit.near("slate").box([BX, EAVE + RIDGE + 1.2, BZ + 2], [2.8, 0.22, 9.6]);
}

/** The lower hall of the turbines, against the east side. */
function turbineHall(kit: Kit): void {
  const [x, z, w, d] = [16.5, -0.5, 14, 11];
  const out = rect(x, z, w, d);
  kit.near("stone").walls(grown(out, 0.2), { from: 0, to: 1.2 });
  kit.near("brick").walls(out, { from: 1.2, to: 10.5, top: false });
  kit.far("brick").walls(out, { from: 0, to: 10.5, top: false });
  pitched(kit, [x, z, w, d], { from: 10.5, high: 3.6, roof: "slate", over: 0.45 });
  kit.both("teal").walls(grown(out, 0.1), { from: 9.3, to: 9.9, top: false });
  kit.near("stone").walls(grown(out, 0.3), { from: 10.1, to: 10.5, top: false, bottom: true });
  const front = z - d / 2;
  for (let i = 0; i < 4; i++) {
    const at = x - w / 2 + 1.9 + i * 3.4;
    archWindow(kit, [at, 2.2, front], 2.1, 6.2);
    archWindow(kit, [at, 2.2, z + d / 2], 2.1, 6.2, Math.PI, false);
  }
  for (let i = 0; i <= 4; i++)
    kit.near("brick").box([x - w / 2 + 0.2 + i * 3.4, 4.6, front], [0.7, 9.2, 0.6], false);
  for (const dz of [-2.7, 2.7])
    archWindow(kit, [x + w / 2, 2.2, z + dz], 2.1, 6.2, -Math.PI / 2, false);
}

/** The cooling tower: a hollow shell on crossed legs over its basin. */
function tower(kit: Kit): void {
  const [x, , z] = TOWER;
  const inner = SHELL.map(([y, r]): P2 => [y, r - 0.35]).toReversed();
  kit.near("concrete").lathe(TOWER, [...SHELL, [37.5, 8], [37.5, 7.5]], 28);
  kit.near("concreteDark").lathe(TOWER, [[37.5, 7.5], ...inner], 28);
  kit.far("concrete").lathe(
    TOWER,
    [
      [0.5, 11.6],
      [24, 6.9],
      [37.5, 8],
    ],
    8,
  );
  kit.far("concreteDark").lathe(
    TOWER,
    [
      [37.5, 8],
      [30, 6.6],
    ],
    6,
  );
  kit.near("concrete").lathe(
    TOWER,
    [
      [4, 11.2],
      [3.6, 11.3],
      [4, 10.85],
    ],
    28,
  );
  kit.near("teal").lathe(
    TOWER,
    [
      [33.6, 7.37],
      [35, 7.6],
    ],
    28,
  );
  // The legs, crossed.
  const foot = circle(x, z, 11.9, 20);
  const head = circle(x, z, 11.05, 20, Math.PI / 20);
  foot.forEach(([a, b], i) => {
    for (const j of [i, (i + 19) % 20]) {
      const [c, d] = head[j]!;
      kit.near("concrete").bar([a, 0, b], [c, 4.1, d], 0.36);
    }
  });
  // The basin, its water, and the fill one sees between the legs.
  kit.near("concrete").lathe(
    TOWER,
    [
      [0, 12.7],
      [0.7, 12.7],
      [0.7, 12.2],
      [0.1, 12.2],
    ],
    28,
  );
  kit.near("water").flat(circle(x, z, 12.3, 28), 0.35);
  kit.near("woodGrey").lathe(
    TOWER,
    [
      [0.3, 9.4],
      [3.4, 9.4],
      [3.9, 0.1],
    ],
    20,
  );
  // A ladder of red lamps up the side, and the warning lamps of the rim.
  for (const a of circle(x, z, 8.1, 4, 0.4)) kit.near("lineLampRed").lamp([a[0], 37.8, a[1]], 0.25);
  const s = kit.fine("lineDark");
  for (const dx of [-0.3, 0.3])
    s.line(
      SHELL.map(([y, r]): V3 => [x + dx, y, z - r - 0.12]),
      0.035,
    );
}

/** Coal in a heap with a flat back for the bulldozer. */
function heap(kit: Kit): void {
  const profile: P2[] = [
    [0, 8.2],
    [1.6, 6.4],
    [3.2, 4.6],
    [3.5, 3.6],
    [3.5, 0.01],
  ];
  kit.near("coal").lathe(HEAP, profile, 18);
  kit.far("coal").lathe(
    HEAP,
    [
      [0, 8.2],
      [3.5, 4],
      [3.5, 0.01],
    ],
    5,
  );
  for (const [dx, dz, r] of [
    [-3, -7.6, 2.6],
    [3.6, 7.6, 2.4],
  ] as const)
    kit.near("coal").lathe(
      [HEAP[0] + dx, 0, HEAP[2] + dz],
      [
        [0, r],
        [r * 0.55, r * 0.35],
        [r * 0.7, 0.01],
      ],
      10,
    );
  // A low wall keeps it from the neighbours.
  kit.near("concrete").box([39.2, 0.8, 5], [0.4, 1.6, 22], false);
  for (let z = -5; z <= 15; z += 4) kit.near("concrete").box([38.9, 1, z], [0.6, 2, 0.5], false);
}

/** The bridge that carries coal up into the boiler house. */
function conveyor(kit: Kit): void {
  const low: V3 = [29, 2.2, 13];
  const high: V3 = [BX + BW / 2, 20.5, 8.5];
  const at = (t: number): V3 => [
    low[0] + (high[0] - low[0]) * t,
    low[1] + (high[1] - low[1]) * t,
    low[2] + (high[2] - low[2]) * t,
  ];
  kit.both("sheetGreen").bar(low, high, 2.1, 2, true);
  kit
    .near("zinc")
    .bar([low[0], low[1] + 1.1, low[2]], [high[0], high[1] + 1.1, high[2]], 2.4, 0.18, true);
  for (let i = 1; i < 12; i++) {
    const [x, y, z] = at(i / 12);
    kit.fine("glass").box([x, y + 0.2, z - 1.08], [0.7, 0.5, 0.1]);
  }
  for (const t of [0.22, 0.48, 0.74]) {
    const [x, y, z] = at(t);
    for (const dz of [-1.2, 1.2])
      kit.near("steelDark").bar([x, 0, z + dz * 1.4], [x, y - 0.9, z + dz * 0.7], 0.32);
    for (let h = 2.5; h < y - 2; h += 3.4)
      kit.fine("steelDark").bar([x, h, z - 1.3], [x, h + 2.4, z + 1.3], 0.14);
    kit.far("steelDark").box([x, (y - 1) / 2, z], [0.3, y - 1, 1.8], false);
  }
  // The hopper at its foot.
  kit.near("steelYellow").walls(rect(30, 13.2, 2, 2), {
    from: 1.6,
    to: 3.6,
    into: rect(30, 13.2, 3.4, 3.4),
    top: false,
  });
  kit.near("coal").flat(rect(30, 13.2, 3.2, 3.2), 3.4);
  for (const dx of [-0.9, 0.9])
    for (const dz of [-0.9, 0.9])
      kit.near("steelDark").box([30 + dx, 0.8, 13.2 + dz], [0.2, 1.6, 0.2], false);
}

/** Track along the street side with two full wagons and a small black engine. */
function rails(kit: Kit): void {
  const z = -13;
  for (let x = 9.6; x < 39; x += 0.9)
    kit.fine("woodGrey").box([x, 0.08, z], [0.3, 0.14, 2.3], false);
  for (const dz of [-0.72, 0.72]) kit.near("steelDark").box([24, 0.22, z + dz], [30, 0.14, 0.1]);
  for (const x of [23, 31.5]) wagon(kit, x, z);
  // The engine.
  kit.near("steelGreen").box([13.4, 1.7, z], [4.6, 1.5, 2.1]);
  kit.near("steelGreen").box([16.3, 2.3, z], [1.7, 2.7, 2.4]);
  kit.far("steelGreen").box([14.4, 1.8, z], [6.4, 2.2, 2.2], false);
  kit.near("glass").box([16.3, 3, z], [1.74, 0.8, 2.44]);
  kit.near("steelDark").box([16.3, 3.75, z], [2, 0.16, 2.7]);
  kit.near("teal").box([14.4, 1.25, z], [6.5, 0.22, 2.46]);
  kit.near("black").lathe(
    [12, 2.45, z],
    [
      [0, 0.25],
      [0.9, 0.22],
      [1, 0.34],
      [1.15, 0.01],
    ],
    8,
  );
  kit.near("lampWarm").box([11.06, 1.7, z], [0.1, 0.3, 0.3]);
  wheels(kit, [12.2, 14.6, 16.4], z);
}
function wagon(kit: Kit, x: number, z: number): void {
  const [low, high] = [rect(x, z, 6, 1.6), rect(x, z, 7.2, 2.5)];
  kit.near("rust").walls(low, { from: 1, to: 3, into: high, top: false, bottom: true });
  kit.far("rust").walls(low, { from: 0.6, to: 3, into: high, top: false });
  kit.both("coal").walls(rect(x, z, 7, 2.3), { from: 2.8, to: 3.7, into: rect(x, z, 4, 0.6) });
  kit.near("steelDark").box([x, 0.9, z], [7.6, 0.3, 1.5]);
  for (const dx of [-2.4, -0.8, 0.8, 2.4])
    for (const s of [-1, 1])
      kit.fine("steelDark").bar([x + dx, 1, z + s * 0.82], [x + dx * 1.18, 3, z + s * 1.28], 0.12);
  wheels(kit, [x - 2.6, x - 1.4, x + 1.4, x + 2.6], z);
}
function wheels(kit: Kit, xs: readonly number[], z: number): void {
  for (const x of xs)
    for (const s of [-1, 1])
      kit.near("black").pipe(
        [
          [x, 0.72, z + s * 0.66],
          [x, 0.72, z + s * 0.86],
        ],
        0.45,
        7,
      );
}

/** A bulldozer that pushes the coal from one side of the heap's back to the other. */
function dozer(): Moving {
  const [x, y, z] = [HEAP[0], 3.55, HEAP[2]];
  return {
    build(kit) {
      for (const s of [-1, 1]) {
        kit.near("rubber").box([x + s * 0.95, y + 0.4, z], [0.55, 0.8, 3.2], false);
        kit.near("steelDark").box([x + s * 1.24, y + 0.4, z], [0.06, 0.4, 2.4]);
      }
      kit.near("steelYellow").box([x, y + 1.05, z - 0.3], [1.3, 0.8, 2.7]);
      kit.near("glass").box([x, y + 2.05, z + 0.45], [1.3, 1.1, 1.2]);
      kit.near("steelYellow").box([x, y + 2.7, z + 0.45], [1.55, 0.18, 1.45]);
      kit.near("black").lathe(
        [x + 0.4, y + 1.4, z - 1.2],
        [
          [0, 0.1],
          [1.2, 0.1],
          [1.25, 0.01],
        ],
        6,
      );
      kit.near("steelYellow").box([x, y + 0.75, z - 2.15], [3.4, 1.2, 0.28]);
      for (const s of [-1, 1])
        kit.fine("steelDark").box([x + s * 1.1, y + 0.55, z - 1.7], [0.16, 0.18, 0.8]);
      figure(kit, { at: [x, y + 1.1, z + 0.45], yaw: 0 }, "orange");
    },
    move(m, now) {
      const t = now.time * 0.45 + now.seed * 6.28;
      turned(m, "y", 0, [x, y, z]);
      moved(m, 0, 0, Math.sin(t) * 1.7);
    },
  };
}

/** The washing in the front garden: white where it can be, grey on the side to the chimney. Each sheet sways by itself. */
const LINE_Z = -13.5;
const POSTS = [-35, -24] as const;
function sheets(): Moving[] {
  const top = 2.5;
  // From the far end to the end by the chimney (high x), each half darker than the one before.
  return (
    [
      [-32.8, "white", "white"],
      [-29.5, "white", "concrete"],
      [-26.2, "stoneGrey", "concreteDark"],
    ] as const
  ).map(([x, one, two], i): Moving => ({
    build(kit) {
      for (const [from, stuff] of [
        [-1.3, one],
        [0, two],
      ] as const) {
        const corners: V3[] = [
          [x + from, top, LINE_Z],
          [x + from + 1.3, top, LINE_Z],
          [x + from + 1.3, 0.6, LINE_Z],
          [x + from, 0.6, LINE_Z],
        ];
        kit.near(stuff).facing(corners, [0, 0, -1]);
        kit.near(stuff).facing(corners, [0, 0, 1]);
      }
      for (const dx of [-1.15, 1.15])
        kit.fine(i === 1 ? "red" : "blue").box([x + dx, top, LINE_Z], [0.08, 0.22, 0.08]);
    },
    move: (m, now) =>
      turned(m, "x", 0.2 + 0.18 * Math.sin(now.time * 1.7 + now.seed * 9 + i * 1.9), [
        x,
        top,
        LINE_Z,
      ]),
  }));
}
function laundry(kit: Kit): void {
  const [a, b] = POSTS;
  for (const x of POSTS) {
    kit.near("woodGrey").box([x, 1.35, LINE_Z], [0.16, 2.7, 0.16], false);
    kit.near("woodGrey").box([x, 2.6, LINE_Z], [0.14, 0.12, 0.9]);
  }
  wire(kit, [a, 2.55, LINE_Z], [b, 2.55, LINE_Z], 0.04);
  figure(kit, { at: [a - 1.1, 0, LINE_Z - 0.4], yaw: -Math.PI / 2 }, "red", "blue");
  kit.fine("wood").lathe(
    [a - 0.4, 0, LINE_Z - 1.1],
    [
      [0, 0.28],
      [0.4, 0.38],
      [0.42, 0.01],
    ],
    9,
  );
  kit.fine("white").lathe(
    [a - 0.4, 0.38, LINE_Z - 1.1],
    [
      [0, 0.3],
      [0.16, 0.18],
      [0.22, 0.01],
    ],
    7,
  );
}
