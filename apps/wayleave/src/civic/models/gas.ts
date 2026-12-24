/** Gas: two turbine halls of sheet with their great intakes, two slim stacks, and the old gasworks' office. */
import type { V3 } from "@vektor/shell/shape";
import type { Kit, Model } from "../kit/model";
import {
  bench,
  bush,
  circle,
  door,
  fence,
  figure,
  hedge,
  lampPost,
  pitched,
  rect,
  vehicle,
} from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { archWindow, fanBlades, gallery, lattice, shroud, transformer, wire } from "./power-parts";

const HALLS = [
  [-10, "sheetBlue", "sheetWhite"],
  [6, "sheetWhite", "sheetBlue"],
] as const;
const EAVE = 12;
const STACK = 38;
const STACK_Z = 16;
/** The cooler's fans: four over the raised bank on the west side. */
const FANS: readonly V3[] = [
  [-28.6, 6.6, 1],
  [-24.2, 6.6, 1],
  [-28.6, 6.6, 6.4],
  [-24.2, 6.6, 6.4],
];
const BRIDGE_Z = -9.9;

export const gasPlant: Model = {
  item: "gas-plant",
  high: STACK + 2,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-1, -13, 34, 14) },
    { kind: "sand", ring: rect(-2, 6, 36, 26) },
    { kind: "rail", ring: rect(23.5, 5.5, 16, 25) },
    { kind: "paved", ring: rect(-24.5, -8, 13, 5) },
    { kind: "parking", ring: rect(-10, -16.4, 11, 5) },
  ],
  trees: [
    [-29, 17.5],
    [-22.5, 17.8],
    [29, -16.5],
    [23, -17],
    [17, -16.8],
  ],
  build(kit) {
    for (const [x, body, other] of HALLS) hall(kit, x, body, other);
    for (const [x] of HALLS) stack(kit, x);
    cooler(kit);
    pipeBridge(kit);
    switchyard(kit);
    office(kit);
    barbecue(kit);
    // Fence, cars and green along the street.
    fence(
      kit,
      [
        [-17, 0, -19.5],
        [31.5, 0, -19.5],
        [31.5, 0, 19.5],
        [-31.5, 0, 19.5],
        [-31.5, 0, -19.5],
        [-28, 0, -19.5],
      ],
      1.8,
      "lineGreen",
    );
    hedge(kit, [15, -18.3], [30.5, -18.3], 0.9);
    vehicle(kit, { at: [-13.2, 0, -16.4] }, "steelBlue");
    vehicle(kit, { at: [-7.4, 0, -16.6], yaw: Math.PI }, "steelWhite", "van", "yellow");
    for (const x of [-3, 14]) lampPost(kit, [x, 0, -18]);
    bench(kit, { at: [21, 0, -13.5] });
    for (const x of [19.5, 22.5, 25.5]) bush(kit, [x, 0, -10], 0.9);
    // A gas cylinder store, red and in a row.
    for (let i = 0; i < 8; i++)
      kit.fine(i % 3 ? "red" : "blue").lathe(
        [15.2, 0, -4.5 + i * 0.45],
        [
          [0, 0.18],
          [1.2, 0.18],
          [1.35, 0.06],
          [1.5, 0.05],
        ],
        7,
      );
  },
  moving: FANS.map((at, i) => fanBlades(at, 1.75, 5 + (i % 2), i)),
  smoke: [
    { at: [-10, STACK + 1, STACK_Z], kind: "steam", rate: 3, up: 3 },
    { at: [6, STACK + 1, STACK_Z], kind: "steam", rate: 2, up: 2.5 },
    { at: [4.9, 1.3, -13.6], kind: "smoke", rate: 1.2, up: 0.8 },
  ],
  lamps: [
    { at: [-2, 5, -13], range: 18, color: [30, 24, 16] },
    { at: [23, 8, 6], range: 20, color: [24, 24, 26] },
  ],
};

/** One turbine hall: sheet on a concrete foot, gable to the road, the intake before it. */
function hall(kit: Kit, x: number, body: StuffName, other: StuffName): void {
  const [w, d, z] = [13, 16, 2];
  kit.near("concrete").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 1.4 });
  kit.near(body).walls(rect(x, z, w, d), { from: 1.4, to: EAVE, top: false });
  kit.far(body).walls(rect(x, z, w, d), { from: 0, to: EAVE, top: false });
  kit
    .both("teal")
    .walls(rect(x, z, w + 0.16, d + 0.16), { from: EAVE - 1.1, to: EAVE - 0.4, top: false });
  pitched(kit, [x, z, w, d], { from: EAVE, high: 2.6, roof: "zinc", wall: body, over: 0.45 });
  // A lantern along the ridge lets the heat out.
  kit.near(other).box([x, EAVE + 3, z + 1], [2.6, 1.4, 10]);
  kit.near("zinc").box([x, EAVE + 3.8, z + 1], [3.2, 0.2, 10.6]);
  for (const s of [-1, 1])
    kit.near("steelDark").box([x + s * 1.32, EAVE + 3, z + 1], [0.06, 0.8, 9.2]);
  // Pilasters and a strip of high windows along the long sides.
  for (const s of [-1, 1]) {
    const face = x + s * (w / 2 + 0.1);
    for (let i = 0; i <= 4; i++)
      kit.near("steel").box([face, EAVE / 2, z - d / 2 + 0.2 + i * 3.9], [0.28, EAVE, 0.4], false);
    for (let i = 0; i < 4; i++) {
      const at = z - d / 2 + 2.15 + i * 3.9;
      kit.near("glassWhite").box([x + s * (w / 2), 8.6, at], [0.12, 1.6, 2.7]);
      kit.fine("steelDark").box([face, 8.6, at], [0.06, 1.6, 0.08]);
    }
  }
  // The intake: a great box on legs, louvres in three of its faces.
  const front = z - d / 2;
  const [iz, high, low] = [front - 1.55, 11.4, 6.2];
  kit.both(other).box([x, (high + low) / 2, iz], [9.6, high - low, 3.1]);
  kit.near("zinc").box([x, high + 0.12, iz], [10, 0.24, 3.5]);
  kit.near("teal").box([x, low - 0.14, iz], [9.8, 0.28, 3.3]);
  for (let i = 0; i < 9; i++) {
    const y = low + 0.45 + i * 0.53;
    kit.near("steelDark").box([x, y, iz - 1.62], [8.8, 0.26, 0.2]);
    for (const s of [-1, 1]) kit.fine("steelDark").box([x + s * 4.86, y, iz], [0.14, 0.26, 2.5]);
  }
  kit.far("steelDark").box([x, (high + low) / 2, iz - 1.6], [8.8, high - low - 0.8, 0.1]);
  for (const dx of [-4.4, 0, 4.4])
    kit.near("steel").box([x + dx, low / 2, iz - 1.2], [0.3, low, 0.3], false);
  // Doors for people and for rotors.
  kit.near("teal").box([x - 2.2, 2.1, front - 0.06], [3.4, 4.2, 0.12]);
  for (let i = 1; i < 6; i++)
    kit.fine("steelDark").box([x - 2.2, i * 0.7, front - 0.14], [3.4, 0.05, 0.05]);
  door(
    kit,
    { at: [x + 3.4, 0, front - 0.1] },
    { wide: 1.1, high: 2.2, steps: 1, trim: "steel", leaf: "steelDark" },
  );
  sign(kit.fine("picture"), "bolt", [x + 5.3, 2.2, front - 0.1], 0.8, 0.8);
  // The duct to the stack.
  kit.near("steel").box([x, 4.2, 12.4], [6, 5.4, 4.6]);
  for (let i = 0; i < 4; i++) kit.near("steelDark").box([x, 4.2, 10.8 + i * 1.2], [6.2, 5.6, 0.14]);
  for (const dx of [-2.4, 2.4])
    kit.near("concrete").box([x + dx, 0.75, 12.4], [0.6, 1.5, 4], false);
}

/** A steel stack: white, two red rings, two galleries, a ladder. */
function stack(kit: Kit, x: number): void {
  const at: V3 = [x, 0, STACK_Z];
  kit.near("steelWhite").lathe(
    at,
    [
      [0, 2.3],
      [7, 2.3],
      [9, 1.35],
      [STACK, 1.2],
      [STACK, 1],
      [STACK - 2, 1],
    ],
    24,
  );
  kit.far("steelWhite").lathe(
    at,
    [
      [0, 2.3],
      [9, 1.35],
      [STACK, 1.2],
      [STACK, 0],
    ],
    6,
  );
  for (const y of [STACK - 3, STACK - 10]) {
    kit.near("steelRed").lathe(
      at,
      [
        [y, 1.36],
        [y + 2.6, 1.34],
      ],
      24,
    );
    kit.far("steelRed").lathe(
      at,
      [
        [y, 1.45],
        [y + 2.6, 1.43],
      ],
      6,
    );
  }
  kit.near("black").flat(circle(x, STACK_Z, 1.05, 12), STACK - 1.8);
  for (const y of [18, STACK - 4.4]) gallery(kit, [x, y, STACK_Z], 1.3, 0.85);
  const s = kit.fine("lineDark");
  for (const dx of [-0.28, 0.28])
    s.line(
      [
        [x + dx, 9, STACK_Z - 1.55],
        [x + dx, STACK - 3, STACK_Z - 1.45],
      ],
      0.03,
    );
  for (let y = 9.4; y < STACK - 3; y += 0.6)
    s.line(
      [
        [x - 0.28, y, STACK_Z - 1.52],
        [x + 0.28, y, STACK_Z - 1.52],
      ],
      0.02,
    );
  for (const a of circle(x, STACK_Z, 1.4, 3, 1))
    kit.near("lineLampRed").lamp([a[0], STACK - 0.3, a[1]], 0.22);
}

/** The air cooler: a bank on legs with slanted bundles and four fans on top. */
function cooler(kit: Kit): void {
  const [x, z, w, d] = [-26.4, 3.7, 9.4, 11.4];
  for (const dx of [-4.2, 0, 4.2])
    for (const dz of [-5.2, 0, 5.2])
      kit.near("steel").box([x + dx, 1.9, z + dz], [0.35, 3.8, 0.35], false);
  for (const dz of [-5.2, 5.2])
    for (const s of [-1, 1])
      kit.fine("steelDark").bar([x, 0.3, z + dz], [x + s * 4.2, 3.6, z + dz], 0.12);
  kit.near("zinc").walls(rect(x, z, w - 1.6, d - 0.4), {
    from: 3.8,
    to: 5.8,
    into: rect(x, z, w, d),
    top: false,
    bottom: true,
  });
  kit.far("zinc").walls(rect(x, z, w, d), { from: 3.8, to: 6.6 });
  kit.near("steelWhite").walls(rect(x, z, w + 0.1, d + 0.1), { from: 5.8, to: 6.6 });
  kit.near("teal").walls(rect(x, z, w + 0.2, d + 0.2), { from: 5.8, to: 6.1, top: false });
  for (const at of FANS) shroud(kit, at, 1.85);
  // Its pipe down from the halls.
  kit.near("steelWhite").pipe(
    [
      [-16.6, 3, 6],
      [-19.5, 3, 6],
      [-19.5, 5, 6],
      [-21.6, 5, 6],
    ],
    0.5,
    8,
  );
  kit.near("concrete").box([-19.5, 1.25, 6], [0.6, 2.5, 0.6], false);
}

/** Pipes on trestles across the front: gas in yellow, water in teal, air in white. */
function pipeBridge(kit: Kit): void {
  const [a, b] = [-21, 15];
  for (let x = a; x <= b; x += 6) {
    for (const dz of [-0.75, 0.75])
      kit.near("steelDark").box([x, 2.5, BRIDGE_Z + dz], [0.22, 5, 0.22], false);
    kit.near("steelDark").box([x, 4.6, BRIDGE_Z], [0.26, 0.22, 2]);
    kit.near("steelDark").box([x, 5.7, BRIDGE_Z], [0.2, 0.16, 1.9]);
  }
  for (const [dz, y, r, stuff] of [
    [-0.55, 5.02, 0.3, "steelYellow"],
    [0.2, 4.95, 0.24, "teal"],
    [0.75, 4.92, 0.2, "steelWhite"],
  ] as const) {
    kit.near(stuff).pipe(
      [
        [a, y, BRIDGE_Z + dz],
        [b, y, BRIDGE_Z + dz],
      ],
      r,
      8,
    );
    for (let x = a + 3; x < b; x += 6)
      kit.fine("steel").pipe(
        [
          [x, y, BRIDGE_Z + dz],
          [x + 0.18, y, BRIDGE_Z + dz],
        ],
        r + 0.07,
        8,
      );
  }
  kit.far("steelYellow").box([(a + b) / 2, 5, BRIDGE_Z], [b - a, 0.5, 1.6]);
  // Down at the ends, and into each hall.
  kit.near("teal").pipe(
    [
      [a, 4.95, BRIDGE_Z + 0.2],
      [a - 1, 4.95, BRIDGE_Z + 0.2],
      [a - 1, 4.95, -2],
    ],
    0.24,
    8,
  );
  for (const x of [-15, 1])
    kit.near("steelYellow").pipe(
      [
        [x, 5, BRIDGE_Z - 0.55],
        [x, 6, BRIDGE_Z - 0.55],
        [x, 6, -6],
      ],
      0.22,
      8,
    );
  kit.near("steelYellow").pipe(
    [
      [b, 5, BRIDGE_Z - 0.55],
      [b + 0.8, 5, BRIDGE_Z - 0.55],
      [b + 0.8, 0, BRIDGE_Z - 0.55],
    ],
    0.3,
    8,
  );
}

/** Transformers behind their fence, the portal with its lines, and the line's way out. */
function switchyard(kit: Kit): void {
  fence(
    kit,
    [
      [16.6, 0, -5.5],
      [30.6, 0, -5.5],
      [30.6, 0, 17.5],
      [16.6, 0, 17.5],
      [16.6, 0, -5.5],
    ],
    2.2,
  );
  for (const z of [1, 11]) {
    transformer(kit, [20.5, 0, z]);
    // A blast wall between them.
    for (const dx of [-1, 0, 1])
      wire(kit, [20.5 + dx, 4.6, z - 0.3], [27.5, 13.2, z + dx * 1.6], 0.5);
  }
  kit.near("concrete").box([20.5, 2.2, 6], [5, 4.4, 0.4], false);
  kit.far("concrete").box([20.5, 2.2, 6], [5, 4.4, 0.4], false);
  for (const z of [-2.5, 14.5]) lattice(kit, [27.5, 0, z], 2.2, 15);
  kit.both("steelDark").box([27.5, 13.5, 6], [0.5, 0.6, 17.6]);
  for (const z of [-0.6, 1, 2.6, 9.4, 11, 12.6]) {
    kit.near("white").box([27.5, 12.95, z], [0.22, 0.55, 0.22]);
    wire(kit, [27.5, 13.2, z], [31.4, 11.6, z], 0.25);
  }
  sign(kit.fine("sign"), "volts", [23, 1.5, -5.6], 3.2, 0.8);
}

/** The office of the old gasworks: brick, slate, arched windows and a flame in the gable. */
function office(kit: Kit): void {
  const [x, z, w, d] = [-24.5, -14.5, 12.4, 7];
  kit.near("stone").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.8 });
  kit.near("brick").walls(rect(x, z, w, d), { from: 0.8, to: 7.4, top: false });
  kit.far("brick").walls(rect(x, z, w, d), { from: 0, to: 7.4, top: false });
  kit.near("stone").walls(rect(x, z, w + 0.3, d + 0.3), { from: 7, to: 7.4 });
  kit.near("teal").walls(rect(x, z, w + 0.14, d + 0.14), { from: 4, to: 4.45, top: false });
  pitched(kit, [x, z, w, d], { from: 7.4, high: 3.2, roof: "slate", over: 0.4 });
  const front = z - d / 2;
  for (const dx of [-4.4, -2.1, 2.1, 4.4]) {
    archWindow(kit, [x + dx, 1.4, front], 1.2, 2.3);
    archWindow(kit, [x + dx, 4.9, front], 1.1, 1.8);
  }
  for (const dz of [-1.7, 1.7])
    for (const s of [-1, 1]) {
      archWindow(
        kit,
        [x + (s * w) / 2, 1.4, z + dz],
        1.2,
        2.3,
        s < 0 ? Math.PI / 2 : -Math.PI / 2,
        false,
      );
      archWindow(
        kit,
        [x + (s * w) / 2, 4.9, z + dz],
        1.1,
        1.8,
        s < 0 ? Math.PI / 2 : -Math.PI / 2,
        false,
      );
    }
  for (const dx of [-3, 0, 3]) archWindow(kit, [x + dx, 2, z + d / 2], 1.2, 3.6, Math.PI, false);
  door(kit, { at: [x, 0, front - 0.1] }, { wide: 1.5, high: 2.5, steps: 2, leaf: "teal" });
  // A gable over the door with the gasworks' flame.
  kit.near("brick").box([x, 8.2, front + 0.1], [3, 1.8, 0.4]);
  kit.near("stone").box([x, 9.2, front + 0.1], [3.4, 0.24, 0.6]);
  sign(kit.near("picture"), "flame", [x, 8.2, front - 0.12], 1.3, 1.3);
  for (const dx of [-5, 5]) {
    kit.near("brick").box([x + dx, 10, z], [0.8, 2.6, 0.8]);
    kit.near("stone").box([x + dx, 11.4, z], [1.05, 0.2, 1.05]);
  }
}

/** The barbecue beside the gas pipe, and the man who is there to see that nothing happens. */
function barbecue(kit: Kit): void {
  const z = -13.6;
  // The riser with its wheel, warning posts around it.
  kit.near("steelYellow").pipe(
    [
      [3, 0, z],
      [3, 1.6, z],
      [3, 1.9, z + 0.4],
      [3, 1.9, z + 2.6],
      [3, 4.9, BRIDGE_Z - 0.55],
    ],
    0.26,
    8,
  );
  kit.fine("red").pipe(
    circle(0, 0, 0.42, 10)
      .concat([[0.42, 0]])
      .map(([a, b]): V3 => [3 + a, 1.2 + b, z - 0.42]),
    0.05,
    5,
  );
  kit.fine("steelDark").box([3, 1.2, z - 0.3], [0.1, 0.1, 0.3]);
  for (const x of [2.2, 3.8]) kit.fine("red").box([x, 0.4, z + 1], [0.12, 0.8, 0.12], false);
  // The grill: half a drum on legs, coals, sausages.
  for (const dx of [-0.42, 0.42])
    for (const dz of [-0.22, 0.22])
      kit.fine("steelDark").box([4.9 + dx, 0.38, z + dz], [0.06, 0.76, 0.06], false);
  kit.near("black").box([4.9, 0.9, z], [1.15, 0.34, 0.66]);
  kit.fine("fire").box([4.9, 1.08, z], [0.95, 0.02, 0.5]);
  for (let i = 0; i < 5; i++) kit.fine("rust").box([4.55 + i * 0.18, 1.12, z], [0.09, 0.07, 0.34]);
  figure(kit, { at: [5.95, 0, z + 0.1], yaw: Math.PI / 2 }, "orange", "blue");
  kit.fine("steelYellow").lathe(
    [5.95, 1.67, z + 0.1],
    [
      [0, 0.17],
      [0.05, 0.14],
      [0.17, 0.02],
    ],
    8,
  );
  // Tongs like a spear, a bucket of sand, an extinguisher, a folding chair.
  kit.fine("lineGrey").line(
    [
      [5.7, 1.2, z - 0.15],
      [5.2, 1.3, z - 0.1],
    ],
    0.025,
  );
  kit.fine("red").lathe(
    [6.8, 0, z - 0.5],
    [
      [0, 0.16],
      [0.4, 0.22],
      [0.42, 0.02],
    ],
    8,
  );
  kit.fine("red").lathe(
    [6.7, 0, z + 0.5],
    [
      [0, 0.14],
      [0.6, 0.14],
      [0.7, 0.05],
      [0.8, 0.04],
    ],
    8,
  );
  kit.fine("wood").box([7.6, 0.45, z], [0.6, 0.05, 0.55]);
  kit.fine("wood").box([7.9, 0.75, z], [0.06, 0.6, 0.55]);
  for (const dz of [-0.22, 0.22])
    kit.fine("steelDark").box([7.6, 0.22, z + dz], [0.45, 0.44, 0.05], false);
}
