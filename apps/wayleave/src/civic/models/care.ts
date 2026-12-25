/** Clinic and hospital; fire and police are beside this. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, moved, turned } from "../kit/model";
import {
  bench,
  bicycles,
  bush,
  chimney,
  circle,
  clutter,
  door,
  figure,
  hedge,
  lampPost,
  pitched,
  railing,
  rect,
  vehicle,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import { ambulance, band, crossMark, flowerbed, pane } from "./care-parts";
import { fireModels } from "./fire";
import { policeModels } from "./police";

/** Middle of the glass stair tower at the corner, of the revolving door and of the turning cross. */
const STAIR: P2 = [12.3, -6.6];
const DOOR: P2 = [2.5, -7.9];
const SIGNPOST: V3 = [-2.6, 4.6, -13.6];
/** The floor of the clinic stands this high above the street. */
const FLOOR = 0.7;
const EAVES = 8.4;

/** A corner house of the good old years in white plaster, a glass stair tower at its corner, the ambulances beside it. */
export const clinic: Model = {
  item: "clinic",
  high: 14.6,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(2.5, -12.4, 14, 7.2) },
    { kind: "parking", ring: rect(-10.2, -8, 9.6, 16) },
    { kind: "paved", ring: rect(-5.2, 6, 2.4, 14) },
    { kind: "paved", ring: rect(-7, 8, 8, 6) },
    { kind: "sand", ring: circle(-9.5, 9.5, 2.2, 14) },
  ],
  trees: [
    [-12.5, 13],
    [-2.5, 12.5],
    [13.8, 12],
    [14, -13.6],
  ],
  build(kit) {
    house(kit);
    stairTower(kit);
    entrance(kit);
    bay(kit);
    grounds(kit);
    skeleton(kit, [8.2, 0, -12.4]);
  },
  moving: [
    // The revolving door turns, for nobody at all most of the day.
    {
      build(kit) {
        for (let i = 0; i < 4; i++)
          kit.at([DOOR[0], FLOOR, DOOR[1]], (i * Math.PI) / 2 + 0.4, (k) => {
            k.near("clear").box([0.68, 1.25, 0], [1.22, 2.3, 0.04]);
            k.near("chrome").box([0.68, 2.42, 0], [1.25, 0.08, 0.07]);
            k.near("chrome").box([0.68, 0.14, 0], [1.25, 0.18, 0.07]);
            k.near("chrome").box([1.3, 1.25, 0], [0.07, 2.4, 0.07], false);
            k.fine("chrome").box([0.75, 1.1, 0.08], [0.8, 0.06, 0.06]);
          });
        kit.near("chrome").box([DOOR[0], FLOOR + 1.25, DOOR[1]], [0.12, 2.5, 0.12], false);
      },
      move: (m, now) => turned(m, "y", now.time * 0.8 + now.seed * 6, [DOOR[0], 0, DOOR[1]]),
    },
    // The green cross on its post.
    {
      build(kit) {
        const [x, y, z] = SIGNPOST;
        crossMark(kit, "near", "green", [x, y, z], 1.7, 0.34);
        crossMark(kit, "far", "green", [x, y, z], 1.7, 0.34);
        for (const side of [-0.19, 0.19]) {
          for (const [dx, dy] of [
            [0, 0],
            [-0.55, 0],
            [0.55, 0],
            [0, 0.55],
            [0, -0.55],
          ] as const)
            kit.near("lineLampGreen").lamp([x + dx, y + dy, z + side], 0.11);
          crossMark(kit, "fine", "white", [x, y, z + side * 0.95], 0.6, 0.02);
        }
      },
      move: (m, now) => turned(m, "y", now.time * 0.7 + now.seed * 4, SIGNPOST),
    },
  ],
  lamps: [
    { at: [2.5, 3.4, -10.6], range: 15, color: [28, 24, 18] },
    { at: [-9, 3, -3], range: 13, color: [20, 20, 22] },
  ],
};

/** Two wings in an L under hipped slate, with sills and shutters that the plaster alone would not give. */
function house(kit: Kit): void {
  const front = rect(3.5, -2, 17, 10);
  const back = rect(7.75, 6.5, 8.5, 9);
  for (const outline of [front, back]) {
    kit.near("stoneGrey").walls(rect0(outline, 0.15), { from: 0, to: FLOOR + 0.3 });
    kit
      .near("plasterFrontWhite")
      .walls(outline, { from: FLOOR + 0.3, to: EAVES - 0.45, top: false });
    kit.far("plasterFrontWhite").walls(outline, { from: 0, to: EAVES, top: false });
    band(kit, outline, EAVES - 0.55, EAVES - 0.1, "teal", 0.08);
    band(kit, outline, FLOOR + 3.62, FLOOR + 3.82, "stone", 0.14);
  }
  pitched(kit, [3.5, -2, 17, 10], {
    from: EAVES,
    high: 4,
    hip: 4.2,
    roof: "slate",
    over: 0.55,
  });
  pitched(kit, [7.75, 5.6, 8.5, 10.8], {
    from: EAVES,
    high: 3.5,
    hip: 3.4,
    roof: "slate",
    over: 0.5,
  });
  // Dormers to the street.
  for (const x of [-1, 3.5, 8]) {
    const z = -5.4;
    kit.near("plasterWhite").box([x, 9.75, z + 0.55], [1.5, 1.3, 1.5]);
    pane(kit, { at: [x, 9.35, z - 0.2] }, 0.9, 0.8, { trim: "white", glass: "glassWarm" });
    for (const side of [-1, 1])
      kit.near("slate").facing(
        [
          [x, 11.15, z - 0.45],
          [x + side * 1.05, 10.35, z - 0.45],
          [x + side * 1.05, 10.35, z + 1.9],
          [x, 11.15, z + 1.9],
        ],
        [side, 1.2, 0],
      );
    kit.near("plasterWhite").facing(
      [
        [x - 0.75, 10.4, z - 0.2],
        [x + 0.75, 10.4, z - 0.2],
        [x, 11.05, z - 0.2],
      ],
      [0, 0, -1],
    );
  }
  for (const [x, z] of [
    [-2.6, -0.5],
    [10, -0.5],
    [7.75, 8.6],
  ] as const) {
    kit.both("brick").box([x, 11.6, z], [0.9, 3, 0.7]);
    kit.near("stone").box([x, 13.2, z], [1.15, 0.2, 0.95]);
    for (const dx of [-0.2, 0.2])
      kit.fine("rust").lathe(
        [x + dx, 13.3, z],
        [
          [0, 0.13],
          [0.45, 0.1],
        ],
        8,
      );
  }
  // Green shutters and window boxes on the street side, where the bays of the front fall.
  const bays = 6;
  const wide = 17 / bays;
  for (let i = 0; i < bays; i++) {
    const x = -5 + (i + 0.5) * wide;
    for (const [row, base] of [FLOOR + 0.3, 4.33].entries()) {
      const high = (EAVES - 0.45 - FLOOR - 0.3) / 2;
      const y = base + high * 0.53;
      if (row === 0 && x > 0 && x < 9.5) continue;
      if (x > 9) continue;
      for (const side of [-1, 1])
        kit.near("steelGreen").box([x + side * wide * 0.3, y, -7.07], [0.34, high * 0.58, 0.07]);
      if (row === 1 && i % 2 === 0) {
        kit.fine("wood").box([x, base + high * 0.17, -7.2], [1.3, 0.24, 0.3]);
        for (let k = 0; k < 6; k++)
          kit
            .fine(k % 2 ? "red" : "hedge")
            .box([x - 0.55 + k * 0.22, base + high * 0.17 + 0.2, -7.2], [0.2, 0.18, 0.24]);
      }
    }
  }
  // Drain pipes at the corners, and the green cross over the door.
  for (const [x, z] of [
    [-4.85, -7.12],
    [-4.85, 3.12],
    [3.35, 11.1],
    [12.15, 11.1],
  ] as const)
    kit.near("zinc").box([x, EAVES / 2, z], [0.14, EAVES, 0.14], false);
  kit.near("white").box([2.5, 6.45, -7.14], [2, 2, 0.12]);
  crossMark(kit, "near", "green", [2.5, 6.45, -7.26], 1.6, 0.12);
  crossMark(kit, "far", "green", [2.5, 6.45, -7.3], 1.7, 0.12);
  door(kit, { at: [7.75, 0, 11.05], yaw: Math.PI }, { wide: 1.6, steps: 4 });
}
/** The outline of `rect()` grown a little, for plinths. */
function rect0(outline: readonly P2[], by: number): P2[] {
  const [a, , c] = outline as readonly [P2, P2, P2, P2];
  return rect((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, c[0] - a[0] + by * 2, c[1] - a[1] + by * 2);
}

/** Round, all glass, with the stair winding up inside: the clinic's lantern at night. */
function stairTower(kit: Kit): void {
  const [x, z] = STAIR;
  const r = 3.1;
  const top = 10.8;
  kit.near("stoneGrey").walls(circle(x, z, r + 0.15, 24), { from: 0, to: FLOOR });
  kit.near("clear").walls(circle(x, z, r, 24), { from: FLOOR, to: top, top: false });
  kit.far("glassFront").walls(circle(x, z, r, 8), { from: 0, to: top, top: false });
  // Mullions and floor rings.
  for (const [px, pz] of circle(x, z, r + 0.03, 12, Math.PI / 12))
    kit.near("white").box([px, (FLOOR + top) / 2, pz], [0.09, top - FLOOR, 0.09], false);
  for (const y of [FLOOR + 1.1, 4.4, 7.7])
    kit.near("white").lathe(
      [x, y, z],
      [
        [0, r - 0.05],
        [0, r + 0.09],
        [0.16, r + 0.09],
        [0.16, r - 0.05],
      ],
      24,
    );
  // The stair: a core that glows and steps around it, landing by landing.
  kit.near("glassWarm").lathe(
    [x, FLOOR, z],
    [
      [0, 0.55],
      [top - FLOOR - 0.4, 0.55],
    ],
    10,
  );
  const rail: V3[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 0.34 - 1.2;
    const y = FLOOR + 0.15 + i * 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    kit.near("wood").bar([x + c * 0.5, y, z + s * 0.5], [x + c * 2.5, y, z + s * 2.5], 0.62, 0.1);
    rail.push([x + c * 2.5, y + 1, z + s * 2.5]);
  }
  kit.fine("lineTeal").line(rail, 0.045, 0, 4);
  band(kit, circle(x, z, r, 24), top, top + 0.5, "teal", 0.08);
  kit.near("stone").lathe(
    [x, top + 0.5, z],
    [
      [0, r + 0.1],
      [0, r + 0.35],
      [0.22, r + 0.35],
      [0.22, r - 0.1],
    ],
    24,
  );
  const dome: readonly P2[] = [
    [0, r + 0.05],
    [0.7, r * 0.92],
    [1.5, r * 0.66],
    [2.1, r * 0.3],
    [2.3, 0.35],
  ];
  kit.near("copper").lathe([x, top + 0.7, z], dome, 24);
  kit.far("copper").lathe(
    [x, top + 0.5, z],
    [
      [0, r + 0.1],
      [1.6, r * 0.65],
      [2.6, 0],
    ],
    8,
  );
  kit.near("white").lathe(
    [x, top + 2.95, z],
    [
      [0, 0.4],
      [0.35, 0.4],
      [0.4, 0.55],
      [0.55, 0.05],
    ],
    10,
  );
  kit.near("gold").lathe(
    [x, top + 3.5, z],
    [
      [0, 0.02],
      [0.14, 0.16],
      [0.3, 0.02],
      [0.7, 0.01],
    ],
    8,
  );
}

/** Steps, a long ramp, the drum of the revolving door under a round canopy, and the name. */
function entrance(kit: Kit): void {
  const [x, z] = DOOR;
  kit.near("stoneGrey").box([x, FLOOR / 2, -8.7], [5, FLOOR, 3.4], false);
  kit.far("stoneGrey").box([x, FLOOR / 2, -8.7], [5, FLOOR, 3.4], false);
  for (let i = 0; i < 3; i++)
    kit
      .near("stone")
      .box([x + 0.5, (FLOOR * (3 - i)) / 8, -10.55 - i * 0.34], [3.6, (FLOOR * (3 - i)) / 4, 0.34]);
  // The ramp comes along the house from the side of the ambulances.
  const [from, to] = [-4.6, 0];
  const ramp: V3[] = [
    [from, 0.02, -9.9],
    [to, FLOOR, -9.9],
    [to, FLOOR, -8.3],
    [from, 0.02, -8.3],
  ];
  kit.near("paving").facing(ramp, [0, 1, 0]);
  for (const [zz, out] of [
    [-9.9, -1],
    [-8.3, 1],
  ] as const)
    kit.near("stoneGrey").facing(
      [
        [from, 0, zz],
        [to, 0, zz],
        [to, FLOOR, zz],
      ],
      [0, 0, out],
    );
  for (const zz of [-9.82, -8.38])
    railing(
      kit,
      [
        [from, 0, zz],
        [to, FLOOR, zz],
      ],
      1,
      "lineWhite",
      1.5,
    );
  railing(
    kit,
    [
      [4.9, FLOOR, -7.2],
      [4.9, FLOOR, -10.3],
    ],
    1,
    "lineWhite",
    1.2,
  );
  // The drum: curved glass left and right, open to the front.
  for (const [a, b] of [
    [-0.75, 0.75],
    [Math.PI - 0.75, Math.PI + 0.75],
  ] as const) {
    kit.near("clear").lathe(
      [x, FLOOR, z],
      [
        [0, 1.42],
        [2.55, 1.42],
      ],
      8,
      [a, b],
    );
    for (const e of [a, b])
      kit
        .near("chrome")
        .box([x + Math.cos(e) * 1.44, FLOOR + 1.3, z + Math.sin(e) * 1.44], [0.1, 2.6, 0.1], false);
  }
  kit.near("black").box([x, FLOOR + 1.3, -7.03], [2.9, 2.6, 0.04], false);
  kit.near("rubber").flat(circle(x, z, 1.4, 16), FLOOR + 0.02);
  kit.near("white").lathe(
    [x, FLOOR + 2.55, z],
    [
      [0, 0],
      [0, 2.1],
      [0.1, 2.25],
      [0.55, 2.25],
      [0.62, 2.05],
      [0.62, 0],
    ],
    24,
  );
  kit.near("teal").lathe(
    [x, FLOOR + 2.72, z],
    [
      [0, 2.28],
      [0.3, 2.28],
    ],
    24,
  );
  kit.far("white").box([x, FLOOR + 2.85, z - 0.4], [4, 0.6, 3], false);
  sign(kit.near("sign"), "clinic", [x, 4.55, -9.85], 3.6, 0.9);
  kit.near("steelDark").box([x, 4.55, -9.8], [3.75, 1, 0.08]);
  for (const dx of [-1.4, 1.4]) kit.near("steelDark").box([x + dx, 4.0, -9.75], [0.08, 0.3, 0.08]);
  for (const dx of [-1.1, 1.1])
    kit.near("lampWarm").box([x + dx, FLOOR + 2.5, z - 1], [0.5, 0.08, 0.3]);
  // A pot with a little tree on either side.
  for (const dx of [-2.05, 2.05]) {
    kit.near("teal").lathe(
      [x + dx, FLOOR, -9.9],
      [
        [0, 0.28],
        [0.55, 0.38],
        [0.62, 0.42],
        [0.62, 0.05],
      ],
      10,
    );
    bush(kit, [x + dx, FLOOR + 0.55, -9.9], 0.38, 0.35);
  }
}

/** Where the ambulances stand, beside the house under a flat roof of timber with solar panels. */
function bay(kit: Kit): void {
  kit.near("wood").box([-9.6, 3.62, -2.5], [9.2, 0.32, 8]);
  kit.near("teal").walls(rect(-9.6, -2.5, 9.34, 8.14), { from: 3.7, to: 3.96, top: false });
  kit.both("gravel").flat(rect(-9.6, -2.5, 9.34, 8.14), 3.9);
  kit.far("wood").box([-9.6, 3.62, -2.5], [9.2, 0.32, 8], false);
  for (const x of [-13.9, -9.6]) {
    for (const z of [-6.2, 1.2]) {
      if (x === -9.6 && z < 0) continue;
      kit.near("steelWhite").box([x, 1.75, z], [0.18, 3.5, 0.18], false);
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -13 + i * 2.2;
    kit.near("steelBlue").bar([x, 4.15, -3.6], [x, 4.55, -1.2], 1.9, 0.07, true);
    kit.fine("chrome").bar([x, 4.19, -3.6], [x, 4.59, -1.2], 0.05, 0.05);
  }
  sign(kit.near("sign"), "emergency", [-11.6, 3.7, -6.64], 3.2, 0.8);
  kit.near("red").box([-11.6, 3.7, -6.57], [3.35, 0.9, 0.1]);
  ambulance(kit, { at: [-11.5, 0, -3.4] });
  door(kit, { at: [-5.02, 0, -2], yaw: Math.PI / 2 }, { wide: 2, steps: 4, trim: "white" });
  // Bollards, and an oxygen cage against the house.
  for (const x of [-13.9, -11.8, -9.7])
    kit.near("yellow").lathe(
      [x, 0, 2.2],
      [
        [0, 0.13],
        [0.9, 0.13],
        [0.98, 0.02],
      ],
      8,
    );
  for (let i = 0; i < 4; i++)
    kit.fine(i % 2 ? "white" : "green").lathe(
      [-5.55, 0, 0.6 + i * 0.4],
      [
        [0, 0.16],
        [1.3, 0.16],
        [1.45, 0.05],
        [1.55, 0.05],
      ],
      8,
    );
  figure(kit, { at: [-9.6, 0, -3.2], yaw: 1.2 }, "green", "green");
}

function grounds(kit: Kit): void {
  hedge(kit, [-15.3, -0.5], [-15.3, 15.2], 1.2);
  hedge(kit, [-15.3, 15.2], [15.2, 15.2], 1.2);
  hedge(kit, [15.2, 15.2], [15.2, -2], 1.2);
  hedge(kit, [-1, -15.3], [-0.2, -15.3], 0.9);
  hedge(kit, [5.6, -15.3], [11.6, -15.3], 0.9);
  // Front garden.
  flowerbed(kit, [13.2, -11.6], 1.3, "red");
  flowerbed(kit, [-2.6, -13.6], 1, "yellow");
  kit.near("steelWhite").box([SIGNPOST[0], 1.85, SIGNPOST[2]], [0.18, 3.7, 0.18], false);
  kit.far("steelWhite").box([SIGNPOST[0], 1.85, SIGNPOST[2]], [0.3, 3.7, 0.3], false);
  lampPost(kit, [6.6, 0, -14.6], 3.6);
  bicycles(kit, { at: [11.4, 0, -13.4] }, 4);
  // The garden at the back, for whoever must wait long.
  for (const [x, z] of [
    [-11.8, 7.2],
    [-11.8, 11.6],
  ] as const)
    bush(kit, [x, 0, z], 0.8);
  bench(kit, { at: [-7, 0, 11.2] });
  bench(kit, { at: [0, 0, 13.6] });
  lampPost(kit, [-4, 0, 9.5], 3.4);
  for (let i = 0; i < 3; i++) {
    const z = 4.6 + i * 1.8;
    kit.near("woodGrey").box([0.6, 0.2, z], [4, 0.4, 1], false);
    kit.near("earth").box([0.6, 0.42, z], [3.8, 0.06, 0.8]);
    for (let k = 0; k < 9; k++)
      kit
        .fine(i === 1 && k % 3 === 0 ? "yellow" : "grass")
        .box([-1 + k * 0.42, 0.56, z], [0.28, 0.24, 0.5], false);
  }
  for (let i = 0; i < 3; i++) {
    const x = 13.9;
    const z = 3.2 + i * 1.1;
    kit.near(i === 2 ? "steelYellow" : "steelGreen").box([x, 0.6, z], [0.9, 1.2, 0.9], false);
    kit.fine("black").box([x, 1.25, z], [0.98, 0.1, 0.98]);
  }
}

/** He has been waiting for the doctor for some time. He kept his coat on. */
function skeleton(kit: Kit, at: V3): void {
  bench(kit, { at });
  kit.at(at, 0, (k) => {
    const bone = k.fine("lineWhite");
    for (const x of [-0.13, 0.13]) {
      bone.line(
        [
          [x, 0.56, 0.1],
          [x * 1.3, 0.58, -0.38],
          [x * 1.3, 0.08, -0.44],
          [x * 1.4, 0.05, -0.62],
        ],
        0.045,
        0,
        5,
      );
      // Arms: one in the lap, one holding the number.
      bone.line(
        x < 0
          ? [
              [x * 2, 1.18, 0.14],
              [x * 2.6, 0.82, 0.05],
              [x, 0.68, -0.25],
            ]
          : [
              [x * 2, 1.18, 0.14],
              [x * 2.8, 0.85, 0.02],
              [x * 1.8, 1.05, -0.3],
            ],
        0.035,
        0,
        5,
      );
    }
    k.fine("white").box([0.25, 1.14, -0.34], [0.2, 0.26, 0.03]);
    k.fine("red").box([0.25, 1.14, -0.36], [0.06, 0.12, 0.02]);
    bone.line(
      [
        [0, 0.55, 0.12],
        [0, 1.28, 0.16],
      ],
      0.035,
    );
    for (let i = 0; i < 4; i++) {
      const y = 0.82 + i * 0.11;
      bone.line(
        [
          [-0.17, y - 0.02, 0.06],
          [-0.09, y, -0.04],
          [0.09, y, -0.04],
          [0.17, y - 0.02, 0.06],
        ],
        0.022,
      );
    }
    bone.line(
      [
        [-0.26, 1.2, 0.14],
        [0.26, 1.2, 0.14],
      ],
      0.035,
    );
    k.fine("white").lathe(
      [0, 1.27, 0.1],
      [
        [0, 0.05],
        [0.05, 0.1],
        [0.12, 0.155],
        [0.22, 0.155],
        [0.3, 0.09],
        [0.32, 0.01],
      ],
      10,
    );
    for (const x of [-0.055, 0.055]) k.fine("black").box([x, 1.44, -0.05], [0.06, 0.06, 0.03]);
    k.fine("black").box([0, 1.33, -0.025], [0.1, 0.02, 0.03]);
    // The coat, open, and his hat.
    k.fine("red").box([0, 0.92, 0.25], [0.58, 0.72, 0.08]);
    for (const x of [-0.27, 0.27]) {
      k.fine("red").box([x, 0.92, 0.12], [0.12, 0.66, 0.24]);
      k.fine("red").box([x, 0.53, -0.04], [0.2, 0.08, 0.34]);
    }
    k.fine("black").lathe(
      [0, 1.55, 0.1],
      [
        [0, 0.24],
        [0.03, 0.24],
        [0.04, 0.14],
        [0.2, 0.13],
        [0.21, 0.01],
      ],
      10,
    );
  });
}

// The hospital: two bed towers of 1968, the glass hall that joined them fifty years later, and the pad on the taller one.

/** Middle and roof of the tall tower, of the lower one, and where the helicopter rests. */
const TALL = { x: -22, z: 3, wide: 17, deep: 12, high: 31.5 };
const LOW = { x: 22, z: 3, wide: 17, deep: 12, high: 24.7 };
const PAD = TALL.high + 1.5;
const HELI: V3 = [TALL.x, PAD, TALL.z];
const MAST = 3.35;
const TAIL: V3 = [HELI[0] + 0.3, PAD + 2.55, HELI[2] + 5.45];
/** Where the patient smokes. */
const NO_SMOKING: V3 = [9.4, 0, -13.2];

export const hospital: Model = {
  item: "hospital",
  high: 36,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -13, 22, 14) },
    { kind: "parking", ring: rect(-23, -12.5, 24, 15) },
    { kind: "paved", ring: rect(23, -12, 3, 16) },
    { kind: "paved", ring: rect(23, -12, 24, 3) },
    { kind: "paved", ring: circle(23, -12, 5, 20) },
    { kind: "water", ring: circle(30.5, -16, 2.6, 18) },
    { kind: "parking", ring: rect(0, 15.5, 68, 8) },
    { kind: "paved", ring: rect(0, 10, 26, 3) },
  ],
  trees: [
    [14.5, -17],
    [15, -6.8],
    [31.5, -7.5],
    [34, -2],
    [34, 8],
    [-34, 6],
    [-34, -2],
  ],
  build(kit) {
    tower(kit, TALL);
    tower(kit, LOW);
    clutter(kit, [LOW.x, LOW.z, 14, 6], LOW.high, 7, 3);
    for (let i = 0; i < 5; i++) {
      const x = LOW.x - 5.6 + i * 2.8;
      kit
        .near("steelBlue")
        .bar([x, LOW.high + 0.5, 5.4], [x, LOW.high + 1.5, 7.6], 2.4, 0.08, true);
    }
    atrium(kit);
    helipad(kit);
    emergency(kit);
    garden(kit);
    smoker(kit);
    behind(kit);
  },
  moving: [
    {
      build: helicopter,
      move(m, now) {
        turned(m, "y", 0, HELI);
        moved(m, 0, lift(now.time, now.seed), 0);
      },
    },
    {
      build(kit) {
        const y = PAD + MAST;
        for (let i = 0; i < 4; i++)
          kit.at([HELI[0], y, HELI[2]], (i * Math.PI) / 2, (k) => {
            k.near("steelDark").box([2.7, 0.05, 0], [5, 0.05, 0.36]);
            k.near("yellow").box([5.3, 0.05, 0], [0.45, 0.07, 0.38]);
          });
        kit.near("chrome").box([HELI[0], y + 0.08, HELI[2]], [0.5, 0.3, 0.5]);
        kit.far("steelDark").box([HELI[0], y + 0.05, HELI[2]], [10, 0.05, 0.4]);
      },
      move(m, now) {
        turned(m, "y", now.time * 9 + now.seed * 6, HELI);
        moved(m, 0, lift(now.time, now.seed), 0);
      },
    },
    {
      build(kit) {
        const [x, y, z] = TAIL;
        kit.near("steelDark").box([x, y, z], [0.05, 1.7, 0.16]);
        kit.near("steelDark").box([x, y, z], [0.05, 0.16, 1.7]);
      },
      move(m, now) {
        turned(m, "x", now.time * 13, TAIL);
        moved(m, 0, lift(now.time, now.seed), 0);
      },
    },
  ],
  smoke: [
    { at: [NO_SMOKING[0] - 1.05, 1.75, NO_SMOKING[2] - 0.2], kind: "smoke", rate: 0.5, up: 0.35 },
  ],
  lamps: [
    { at: [0, 4, -11], range: 22, color: [34, 28, 20] },
    { at: [-22, 3.4, -9], range: 17, color: [30, 24, 20] },
    { at: [23, 4, -12], range: 17, color: [24, 18, 11] },
    { at: [TALL.x, PAD + 2, TALL.z - 5], range: 14, color: [10, 22, 12] },
  ],
};

/** From 0 to 1 with a soft start and end. */
const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Metres above the pad: down most of the time, now and then up for a look around the town. */
function lift(time: number, seed: number): number {
  const t = (time + seed * 40) % 40;
  const up = ease((t - 22) / 6) * (1 - ease((t - 33) / 6.5));
  return up * (7 + 0.25 * Math.sin(time * 1.7));
}

/** A slab of beds: bands of windows, a concrete ledge at every floor, a stair shaft at the outer end. */
function tower(kit: Kit, { x, z, wide, deep, high }: typeof TALL): void {
  const outline = rect(x, z, wide, deep);
  const storey = 3.4;
  const foot = 0.9;
  const floors = Math.round((high - foot) / storey);
  const step = (high - foot) / floors;
  kit.near("concreteDark").walls(rect(x, z, wide + 0.3, deep + 0.3), { from: 0, to: foot });
  kit.near("slabFront").walls(outline, { from: foot, to: high, top: false });
  kit.far("slabFront").walls(outline, { from: 0, to: high, top: false });
  kit.both("gravel").flat(outline, high);
  for (let i = 1; i < floors; i++) {
    const y = foot + i * step;
    for (const side of [-1, 1]) {
      kit.near("concrete").box([x, y, z + side * (deep / 2 + 0.3)], [wide + 0.5, 0.18, 0.6]);
      // Coloured blinds let down here and there.
      for (let k = 0; k < 3; k++) {
        const at = x - wide / 2 + 1.6 + ((i * 7 + k * 5 + (side > 0 ? 3 : 0)) % 6) * (wide / 6);
        kit
          .fine(k === 1 ? "steelOrange" : "steelGreen")
          .box([at, y + step * 0.72, z + side * (deep / 2 + 0.06)], [1.5, step * 0.22, 0.08]);
      }
    }
  }
  // Fins between the bays keep the sun off and the long wall honest.
  for (let i = 0; i <= 3; i++) {
    const at = x - wide / 2 + (i * wide) / 3;
    for (const side of [-1, 1])
      kit
        .near("concrete")
        .box([at, high / 2 + 0.3, z + side * (deep / 2 + 0.35)], [0.28, high - 0.6, 0.7]);
  }
  band(kit, outline, high - 0.6, high + 0.15, "teal", 0.34);
  kit.near("concrete").walls(rect(x, z, wide + 0.3, deep + 0.3), {
    from: high + 0.15,
    to: high + 0.85,
    top: false,
  });
  kit.near("concrete").walls(rect(x, z, wide, deep), { from: high, to: high + 0.85, top: false });
  // The stair shaft, a slit of glass up its face.
  const end = x + Math.sign(x) * (wide / 2 + 1.5);
  const shaft = rect(end, z, 3, 6);
  kit.both("concrete").walls(shaft, { from: 0, to: high + 3.2, top: true });
  kit.near("concreteDark").box([end, high + 3.35, z], [3.4, 0.3, 6.4]);
  for (const side of [-1, 1]) {
    kit.near("glassWhite").box([end, high / 2 + 1.4, z + side * 3.03], [0.8, high - 1.6, 0.05]);
    for (let y = 3; y < high; y += 1.7)
      kit.fine("concrete").box([end, y, z + side * 3.07], [0.95, 0.12, 0.08]);
  }
  kit
    .near("glassWhite")
    .box([end + Math.sign(x) * 1.53, high / 2 + 1.4, z], [0.05, high - 1.6, 0.8]);
  // A pipe of the old kind down the back.
  kit.near("rust").box([x + wide * 0.17, high / 2, z + deep / 2 + 0.12], [0.3, high, 0.3], false);
}

/** Three storeys of glass between timber posts, under a long glass vault: warm by night. */
function atrium(kit: Kit): void {
  const [x0, x1, z0, z1, high] = [-13.5, 13.5, -5.5, 8.5, 12.3];
  const outline: P2[] = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  kit.near("stoneGrey").walls(rect(0, 1.5, 27.2, 14.2), { from: 0, to: 0.4 });
  kit.near("glassFront").walls(outline, { from: 0.4, to: high, top: false });
  kit.far("glassFront").walls(outline, { from: 0, to: high, top: false });
  kit.both("gravel").flat(outline, high);
  band(kit, outline, high, high + 0.5, "teal", 0.25);
  for (const y of [4.37, 8.33])
    kit
      .near("wood")
      .walls(rect(0, 1.5, 27.3, 14.3), { from: y - 0.14, to: y + 0.14, bottom: true });
  for (let i = 0; i <= 6; i++) {
    const x = x0 + 0.3 + (i * 26.4) / 6;
    for (const z of [z0 - 0.22, z1 + 0.22])
      kit.near("wood").box([x, high / 2, z], [0.28, high, 0.45], false);
  }
  // The vault: ribs of timber and clear panes over a garden one can guess at.
  const arc = (x: number, r: number, rise: number): V3[] =>
    Array.from({ length: 11 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI;
      return [x, high + 0.5 + Math.sin(a) * rise, 1.5 - Math.cos(a) * r];
    });
  const rows = [-11, 11].map((x) => arc(x, 5.6, 3.4));
  kit.near("clear").grid(rows);
  kit.far("steel").grid([-11, 11].map((x) => arc(x, 5.6, 3.4).filter((_, i) => i % 2 === 0)));
  for (let i = 0; i <= 8; i++) kit.near("wood").bars(arc(-11 + i * 2.75, 5.65, 3.45), 0.18, 0.22);
  kit.near("wood").bar([-11, high + 3.97, 1.5], [11, high + 3.97, 1.5], 0.3, 0.25, true);
  for (const x of [-11, 11]) {
    const end = arc(x, 5.6, 3.4);
    kit.both("glass").facing(x < 0 ? end : end.toReversed(), [Math.sign(x), 0, 0]);
  }
  for (let i = 0; i < 7; i++)
    bush(kit, [-9 + i * 3, high, 1.5 + (i % 2 ? 1.6 : -1.6)], 0.7 + (i % 3) * 0.2, 0.3);
  for (const x of [-12.3, 12.3])
    for (let z = -2; z <= 6; z += 4) kit.near("grass").box([x, high + 0.18, z], [1.6, 0.3, 3]);
  // The way in: a canopy that waves a little, on two forked posts.
  const wave = Array.from({ length: 13 }, (_, i): [number, number] => [
    -9 + i * 1.5,
    4.55 + Math.sin(i * 1.05) * 0.28,
  ]);
  for (let i = 1; i < wave.length; i++) {
    const [a, b] = [wave[i - 1]!, wave[i]!];
    kit.near("wood").bar([a[0], a[1], -8.2], [b[0], b[1], -8.2], 5.6, 0.22, true);
    kit.near("white").bar([a[0], a[1] + 0.16, -8.2], [b[0], b[1] + 0.16, -8.2], 5.8, 0.1, true);
  }
  kit.far("white").box([0, 4.6, -8.2], [18, 0.4, 5.6]);
  for (const x of [-7, 7]) {
    kit.near("steelWhite").bar([x, 0, -10], [x, 3, -10], 0.22);
    for (const dx of [-1.3, 1.3])
      kit.near("steelWhite").bar([x, 3, -10], [x + dx, 4.45, -10], 0.14);
  }
  kit.near("glassWarm").box([0, 1.95, -5.55], [6, 3.1, 0.1], false);
  for (let i = -3; i <= 3; i++) kit.near("chrome").box([i, 1.95, -5.63], [0.08, 3.1, 0.06], false);
  kit.near("chrome").box([0, 3.55, -5.63], [6.2, 0.14, 0.08]);
  sign(kit.near("sign"), "hospital", [0, 5.75, -10.9], 7, 1.75);
  kit.near("steelDark").box([0, 5.75, -10.83], [7.25, 1.95, 0.1]);
  for (const x of [-3, 3]) kit.near("steelDark").box([x, 4.9, -10.8], [0.12, 0.5, 0.12]);
  for (const x of [-4.5, 0, 4.5]) kit.near("lampWarm").box([x, 4.3, -8.6], [1.4, 0.08, 0.3]);
}

function helipad(kit: Kit): void {
  const { x, z, high } = TALL;
  kit.near("concrete").box([x, PAD - 0.2, z], [13, 0.4, 13]);
  kit.far("concrete").box([x, PAD - 0.2, z], [13, 0.4, 13], false);
  for (const dx of [-5, 5])
    for (const dz of [-4.5, 4.5])
      kit
        .near("steelDark")
        .box([x + dx, (high + PAD) / 2 - 0.2, z + dz], [0.3, PAD - high, 0.3], false);
  picture(kit.near("picture"), "helipad", [
    [x + 5.5, PAD + 0.05, z + 5.5],
    [x + 5.5, PAD + 0.05, z - 5.5],
    [x - 5.5, PAD + 0.05, z - 5.5],
    [x - 5.5, PAD + 0.05, z + 5.5],
  ]);
  kit.far("white").flat(rect(x, z, 8, 8), PAD + 0.06);
  // A net around the edge and green lamps at its corners.
  const edge = [
    [-6.5, -6.5],
    [6.5, -6.5],
    [6.5, 6.5],
    [-6.5, 6.5],
    [-6.5, -6.5],
  ] as const;
  kit.near("lineYellow").line(
    edge.map(([a, b]): V3 => [x + a * 1.12, PAD - 0.1, z + b * 1.05]),
    0.05,
  );
  for (let i = -6; i <= 6; i += 2)
    for (const side of [-1, 1]) {
      kit.fine("lineYellow").line(
        [
          [x + i, PAD - 0.3, z + side * 6.5],
          [x + i * 1.12, PAD - 0.1, z + side * 6.82],
        ],
        0.03,
      );
      kit.fine("lineYellow").line(
        [
          [x + side * 6.5, PAD - 0.3, z + i],
          [x + side * 7.28, PAD - 0.1, z + i * 1.05],
        ],
        0.03,
      );
    }
  for (const [a, b] of edge.slice(0, 4))
    for (const k of [0, 0.5])
      kit.near("lineLampGreen").lamp([x + a * (1 - k * 0.04), PAD + 0.15, z + b * (1 - k)], 0.14);
  // The windsock.
  kit.near("lineWhite").line(
    [
      [x + 7.6, high, z + 5.2],
      [x + 7.6, PAD + 3, z + 5.2],
    ],
    0.07,
  );
  kit.near("orange").bar([x + 7.6, PAD + 2.85, z + 5.2], [x + 6.7, PAD + 2.6, z + 4.4], 0.45, 0.45);
  kit.near("white").bar([x + 6.7, PAD + 2.6, z + 4.4], [x + 6, PAD + 2.4, z + 3.8], 0.3, 0.3);
}

/** Yellow, with a red cross: nose to the street, at rest on its skids. */
function helicopter(kit: Kit): void {
  const [x, y, z] = HELI;
  const hull = (sides: number, rows: readonly (readonly [number, number, number])[]): V3[][] =>
    rows.map(([dz, cy, r]) =>
      Array.from({ length: sides + 1 }, (_, i): V3 => {
        const a = (i / sides) * Math.PI * 2;
        return [x + Math.cos(a) * r * 0.9, y + cy + Math.sin(a) * r, z + dz];
      }),
    );
  const body = [
    [-3, 1.45, 0.05],
    [-2.7, 1.5, 0.6],
    [-2, 1.65, 0.95],
    [-0.8, 1.75, 1.15],
    [0.6, 1.75, 1.15],
    [1.6, 1.85, 0.8],
    [2.3, 2, 0.34],
  ] as const;
  kit.near("yellow").grid(hull(12, body.slice(2)));
  kit.near("glass").grid(hull(12, body.slice(0, 3)));
  kit.far("yellow").grid(hull(6, [body[0], body[3], body[6]]));
  kit.near("yellow").bar([x, y + 2, z + 2.1], [x, y + 2.3, z + 5.8], 0.42, 0.42, true);
  kit.far("yellow").bar([x, y + 2, z + 2.1], [x, y + 2.3, z + 5.8], 0.42, 0.42);
  kit.near("red").bar([x, y + 2.15, z + 5.3], [x, y + 3.45, z + 5.9], 0.14, 0.8, true);
  kit.near("red").box([x, y + 2.3, z + 4.9], [1.9, 0.08, 0.5]);
  kit.near("steelDark").box([x, y + 3, z + 0.1], [0.8, 0.35, 1.6]);
  kit.near("chrome").box([x, y + 3.2, z], [0.18, 0.35, 0.18]);
  for (const side of [-1, 1]) {
    kit
      .near("steelDark")
      .bar(
        [x + side * 1.05, y + 0.12, z - 2.1],
        [x + side * 1.05, y + 0.12, z + 1.6],
        0.12,
        0.12,
        true,
      );
    for (const dz of [-1.2, 0.7])
      kit
        .near("steelDark")
        .bar([x + side * 1.05, y + 0.15, z + dz], [x + side * 0.6, y + 0.9, z + dz], 0.1);
    kit.near("white").box([x + side * 1.04, y + 1.65, z + 0.1], [0.04, 0.9, 1]);
    kit.near("red").box([x + side * 1.07, y + 1.65, z + 0.1], [0.03, 0.66, 0.22]);
    kit.near("red").box([x + side * 1.07, y + 1.65, z + 0.1], [0.03, 0.22, 0.66]);
    kit.fine("glass").box([x + side * 0.98, y + 2, z - 1.1], [0.12, 0.6, 0.9]);
  }
  kit.near("lineLampRed").lamp([x, y + 3.55, z + 5.95], 0.1);
}

/** Where the ambulances drive in, under a canopy with a red edge. */
function emergency(kit: Kit): void {
  const x = TALL.x;
  kit.near("concrete").box([x, 4.2, -6.6], [14, 0.4, 7.4]);
  kit.near("red").walls(rect(x, -6.6, 14.1, 7.5), { from: 4, to: 4.7, top: false });
  kit.far("red").box([x, 4.3, -6.6], [14, 0.7, 7.4], false);
  for (const dx of [-6.5, 6.5])
    kit.near("steelWhite").box([x + dx, 2, -9.9], [0.26, 4, 0.26], false);
  sign(kit.near("sign"), "emergency", [x, 5.3, -10.4], 5.6, 1.4);
  kit.near("steelDark").box([x, 5.3, -10.33], [5.8, 1.55, 0.1]);
  kit.near("glassWarm").box([x, 1.7, -3.08], [4.4, 3, 0.1], false);
  for (let i = -2; i <= 2; i++)
    kit.near("steelRed").box([x + i * 1.1, 1.7, -3.16], [0.12, 3.1, 0.08], false);
  kit.near("steelRed").box([x, 3.3, -3.16], [4.6, 0.2, 0.1]);
  for (const dx of [-3, 3]) kit.near("lampRed").box([x + dx, 3.6, -3.25], [0.5, 0.25, 0.2]);
  for (const dx of [-3, 0, 3]) kit.near("lampWhite").box([x + dx, 3.96, -7], [0.8, 0.08, 0.4]);
  ambulance(kit, { at: [x - 4.2, 0, -8.6] });
  ambulance(kit, { at: [x + 4.2, 0, -11.6] });
  // Two who run with a bed.
  kit.fine("chrome").box([x + 1, 0.85, -5.6], [0.8, 0.1, 1.9]);
  kit.fine("white").box([x + 1, 1, -5.6], [0.76, 0.18, 1.8]);
  kit.fine("blue").box([x + 1, 1.13, -5.4], [0.78, 0.12, 1.2]);
  for (const dx of [-0.32, 0.32])
    for (const dz of [-0.8, 0.8])
      kit.fine("black").box([x + 1 + dx, 0.4, -5.6 + dz], [0.08, 0.8, 0.08]);
  figure(kit, { at: [x + 1, 0, -6.9], yaw: Math.PI }, "green", "green");
  figure(kit, { at: [x + 1, 0, -4.3] }, "green", "green");
  railing(
    kit,
    [
      [x - 7, 0, -3.6],
      [x - 7, 0, -10.5],
    ],
    1.05,
    "lineWhite",
    1.4,
  );
}

/** A garden to walk in slowly: a round path, a pond, benches. */
function garden(kit: Kit): void {
  hedge(kit, [11.6, -19.2], [35.2, -19.2], 0.9);
  hedge(kit, [35.2, -19.2], [35.2, -5], 0.9);
  flowerbed(kit, [23, -12], 2.2, "red");
  flowerbed(kit, [17, -16], 1.5, "yellow");
  flowerbed(kit, [30, -8], 1.5, "blue");
  bush(kit, [23, 0.1, -12], 0.8, 1.2);
  for (const [x, z] of [
    [33.3, -15],
    [33.6, -11.5],
  ] as const)
    bush(kit, [x, 0, z], 0.7);
  bench(kit, { at: [18.2, 0, -8.6], yaw: 0.7 });
  bench(kit, { at: [27.8, 0, -16.6], yaw: -2.4 });
  bench(kit, { at: [27, 0, -10.3], yaw: 0 });
  lampPost(kit, [20.5, 0, -17.2], 3.6);
  lampPost(kit, [26.5, 0, -7], 3.6);
  // Reeds and a duck on the pond.
  for (let i = 0; i < 14; i++) {
    const a = i * 0.45;
    kit
      .fine("hedge")
      .box([30.5 + Math.cos(a) * 2.7, 0.35, -16 + Math.sin(a) * 2.7], [0.1, 0.7, 0.1], false);
  }
  kit.fine("white").box([30.2, 0.2, -15.6], [0.5, 0.25, 0.3]);
  kit.fine("white").box([30.0, 0.45, -15.6], [0.18, 0.25, 0.18]);
  kit.fine("orange").box([29.85, 0.45, -15.6], [0.14, 0.07, 0.1]);
  // One in a wheelchair, one pushing.
  const [x, z] = [20.5, -12];
  for (const side of [-0.34, 0.34])
    kit.fine("lineDark").line(
      Array.from({ length: 11 }, (_, i): V3 => [
        x + Math.cos(i * 0.628) * 0.34,
        0.34 + Math.sin(i * 0.628) * 0.34,
        z + side,
      ]),
      0.025,
    );
  kit.fine("steelDark").box([x, 0.55, z], [0.55, 0.08, 0.55]);
  kit.fine("steelDark").box([x + 0.3, 0.85, z], [0.07, 0.65, 0.55]);
  kit.fine("blue").box([x, 0.95, z], [0.3, 0.7, 0.4]);
  kit.fine("plaster").box([x, 1.45, z], [0.22, 0.26, 0.22]);
  kit.fine("blue").box([x - 0.25, 0.65, z], [0.5, 0.14, 0.36]);
  figure(kit, { at: [x + 0.75, 0, z], yaw: Math.PI / 2 }, "white", "white");
}

/** The sign says no. The drip stand says nothing. */
function smoker(kit: Kit): void {
  const [x, , z] = NO_SMOKING;
  kit.near("steelWhite").box([x, 1.1, z], [0.12, 2.2, 0.12], false);
  const disc = (r: number, dz: number): V3[] =>
    Array.from({ length: 20 }, (_, i): V3 => {
      const a = (i / 20) * Math.PI * 2;
      return [x + Math.cos(a) * r, 2.75 + Math.sin(a) * r, z + dz];
    });
  kit.near("red").facing(disc(0.78, -0.07), [0, 0, -1]);
  kit.near("white").facing(disc(0.6, -0.085), [0, 0, -1]);
  kit.near("red").facing(disc(0.78, -0.02), [0, 0, 1]);
  kit.near("black").box([x + 0.05, 2.68, z - 0.11], [0.62, 0.12, 0.02]);
  kit.near("orange").box([x - 0.32, 2.68, z - 0.11], [0.14, 0.12, 0.02]);
  kit.fine("black").box([x - 0.32, 2.92, z - 0.11], [0.05, 0.26, 0.02]);
  kit.near("red").bar([x - 0.42, 3.17, z - 0.13], [x + 0.42, 2.33, z - 0.13], 0.03, 0.14, true);
  // The patient, in a gown, leaning on his stand.
  const px = x - 0.85;
  figure(kit, { at: [px, 0, z - 0.1], yaw: -0.3 }, "blue", "plaster");
  for (const dx of [-0.1, 0.1])
    kit.fine("red").box([px + dx, 0.05, z - 0.16], [0.16, 0.1, 0.32], false);
  kit.fine("white").box([px - 0.14, 1.55, z - 0.24], [0.16, 0.035, 0.035]);
  kit.fine("fire").box([px - 0.235, 1.55, z - 0.24], [0.035, 0.045, 0.045]);
  const sx = px - 0.6;
  kit.fine("lineGrey").line(
    [
      [sx, 0, z],
      [sx, 2.15, z],
    ],
    0.025,
  );
  kit.fine("lineGrey").line(
    [
      [sx - 0.2, 2.15, z],
      [sx + 0.2, 2.15, z],
    ],
    0.02,
  );
  kit.fine("lineGrey").line(
    [
      [sx - 0.3, 0.05, z],
      [sx + 0.3, 0.05, z],
    ],
    0.025,
  );
  kit.fine("lineGrey").line(
    [
      [sx, 0.05, z - 0.3],
      [sx, 0.05, z + 0.3],
    ],
    0.025,
  );
  kit.fine("clear").box([sx + 0.18, 1.92, z], [0.18, 0.34, 0.1]);
  kit.fine("lineWhite").line(
    [
      [sx + 0.18, 1.75, z],
      [px - 0.45, 1.0, z - 0.1],
      [px - 0.25, 1.1, z - 0.1],
    ],
    0.012,
  );
}

/** Behind: cars of the staff, the laundry with its flue, and what a hospital throws out. */
function behind(kit: Kit): void {
  const paints = ["red", "blue", "white", "steelGreen", "yellow", "steelDark"] as const;
  for (let i = 0; i < 16; i++) {
    if (i % 5 === 3) continue;
    vehicle(kit, { at: [-30 + i * 4, 0, 16.6], yaw: Math.PI }, paints[(i * 5) % paints.length]!);
  }
  hedge(kit, [-35.2, 19.4], [35.2, 19.4], 1);
  kit.near("brickPale").box([-3, 1.9, 10.2], [8, 3.8, 3.4], false);
  kit.far("brickPale").box([-3, 1.9, 10.2], [8, 3.8, 3.4], false);
  kit.near("zinc").box([-3, 3.9, 10.2], [8.4, 0.25, 3.8]);
  for (const x of [-5.4, -3, -0.6]) pane(kit, { at: [x, 1.2, 11.92], yaw: Math.PI }, 1.2, 1.5);
  chimney(kit, [3, 0, 10.4], 13, 0.55, "brickPale");
  for (let i = 0; i < 4; i++)
    kit
      .near(i % 2 ? "steelYellow" : "steelGreen")
      .box([6 + i * 1.5, 0.65, 10.4], [1.1, 1.3, 1], false);
}

export const careModels: readonly Model[] = [clinic, hospital, ...fireModels, ...policeModels];
