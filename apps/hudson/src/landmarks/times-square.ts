/**
 * Times Square: the bright screens on the fronts of the map's buildings from 42nd to 48th Street, the stacks of them at both ends, the red
 * steps over the ticket booth, and the ball on its pole on One Times Square. The buildings themselves are the map's.
 */
import { addLight, type Engine, LightKind, type Material, type MeshData } from "@vektor/engine";
import type { Part } from "../game";
import { SURFACES } from "../surfaces";
import { type Model, yawOf } from "./kit/model";
import { type Cell, SQUARE, TALL, WIDE } from "./kit/screens";
import { type P2, Shape, type V3 } from "./kit/shape";
import { STUFFS } from "./kit/stuffs";

/**
 * A wall of the map from its left end to its right, seen from the street, as metres east and uptown of the middle; and the screens
 * on it: from and to as shares of the wall, from and to in height.
 */
type Front = readonly [P2, P2, readonly (readonly [number, number, number, number])[]];
/** One screen over the middle of the wall at each of these heights. */
const stack = (heights: readonly P2[], from = 0.05, to = 0.95) =>
  heights.map(([low, high]) => [from, to, low, high] as const);

const FRONTS: readonly Front[] = [
  // One Times Square: north, west, south and east, to the top.
  [
    [15, -205.9],
    [8.3, -205.9],
    stack([
      [9, 17],
      [19, 33],
      [35, 43],
      [45, 59],
      [61, 78],
    ]),
  ],
  [
    [20.8, -228.3],
    [8.1, -229.2],
    stack([
      [83, 93],
      [95, 108],
    ]),
  ],
  [
    [8.3, -205.9],
    [8.1, -229.2],
    stack([
      [8, 20],
      [23, 45],
      [49, 60],
      [63, 78],
    ]),
  ],
  [
    [8.1, -229.2],
    [7.1, -248.4],
    stack([
      [12, 40],
      [45, 62],
      [66, 92],
      [96, 108],
    ]),
  ],
  [
    [7.1, -248.4],
    [26.2, -248.6],
    stack([
      [14, 34],
      [38, 70],
      [74, 88],
      [92, 108],
    ]),
  ],
  [
    [26.2, -248.6],
    [20.8, -228.3],
    stack([
      [40, 62],
      [66, 92],
      [96, 108],
    ]),
  ],
  [
    [20.8, -228.3],
    [15, -205.9],
    stack([
      [25, 48],
      [52, 76],
    ]),
  ],
  // East side, from 42nd Street up.
  [
    [38.5, -196.5],
    [49.4, -236.8],
    [
      [0.03, 0.48, 8, 32],
      [0.52, 0.97, 6, 24],
    ],
  ],
  [
    [21, -108],
    [35, -169],
    [
      [0.03, 0.4, 6, 22],
      [0.44, 0.97, 8, 24],
    ],
  ],
  [[37.1, -120.4], [37.2, -159.9], [[0.05, 0.95, 30, 58]]],
  [
    [11, -26.9],
    [20, -79],
    [
      [0.02, 0.32, 5, 18],
      [0.36, 0.66, 8, 24],
      [0.7, 0.98, 4, 17],
    ],
  ],
  [
    [7.5, 44.6],
    [8.2, -10],
    [
      [0.02, 0.3, 7, 19],
      [0.34, 0.66, 5, 27],
      [0.7, 0.98, 8, 19],
    ],
  ],
  [[31.6, 44.8], [31.5, 32.1], stack([[24, 55]])],
  [
    [7.4, 100.9],
    [7.6, 82.1],
    stack([
      [6, 20],
      [23, 40],
      [43, 56],
    ]),
  ],
  [[7.6, 82.1], [7.6, 70], stack([[5, 16]])],
  [[7.8, 123.7], [7.9, 100.9], stack([[5, 19]])],
  [[12.8, 115.2], [12.7, 100.8], stack([[26, 62]])],
  [
    [8.3, 179.9],
    [8.3, 149.7],
    stack([
      [8, 30],
      [33, 78],
    ]),
  ],
  [[8.3, 194.8], [8.3, 179.9], stack([[10, 46]])],
  // West side.
  [
    [-24.2, -226.3],
    [-23.4, -195],
    stack([
      [6, 30],
      [34, 76],
      [80, 92],
    ]),
  ],
  [[-22.4, -204.8], [-22.4, -190.2], stack([[8, 46]], 0.1, 0.9)],
  [
    [-22.5, -168.3],
    [-22.6, -107.2],
    [
      [0.02, 0.3, 6, 19],
      [0.33, 0.67, 5, 33],
      [0.7, 0.98, 8, 22],
    ],
  ],
  [
    [-22.8, -84.8],
    [-23, -37.3],
    [
      [0.03, 0.48, 6, 23],
      [0.52, 0.97, 7, 24],
    ],
  ],
  [[-62, -76.3], [-61.8, -48.9], stack([[32, 62]])],
  [[-39.7, -9.2], [-39.8, 5.3], stack([[9, 40]])],
  [[-48, 5.3], [-48.3, 37.3], stack([[12, 60]])],
  [[-41.1, 37.2], [-44.1, 50.7], stack([[8, 30]])],
  [[-48.1, 69.2], [-51.7, 83.9], stack([[5, 18]])],
  [[-53.6, 91.2], [-58.4, 110.9], stack([[4, 13]])],
  [
    [-68.3, 158.8],
    [-77.8, 201.9],
    [
      [0.03, 0.48, 5, 19],
      [0.52, 0.97, 4, 18],
    ],
  ],
  // The north end: the stack on Two Times Square.
  [[-36.5, 159.5], [-24.2, 149.5], stack([[4, 14]])],
  [
    [-38.4, 159.2],
    [-20.2, 161.5],
    stack([
      [20, 34],
      [36, 52],
      [54, 66],
      [68, 83],
      [85, 93],
    ]),
  ],
  [[-23.6, 161.1], [-24.2, 149.5], stack([[5, 15]])],
];

/** How bright the screens are at night. */
const NIGHT = 3;

/** Where the screens change, together: every so many seconds. */
const GROUPS = [2.3, 3.1, 3.7, 4.3, 5.3] as const;
/** Pictures that each screen shows in turn. */
const FRAMES = 3;

interface Screen {
  /** Its wall's left end and, along it, one metre; the way out. In the model's axes. */
  at: P2;
  along: P2;
  out: P2;
  from: number;
  to: number;
  low: number;
  high: number;
}
const SCREENS: readonly Screen[] = FRONTS.flatMap(([[au, av], [bu, bv], some]) => {
  const long = Math.hypot(bu - au, bv - av);
  const [du, dv] = [(bu - au) / long, (bv - av) / long];
  return some.map(([from, to, low, high]) => ({
    at: [au, -av] as const,
    along: [du, -dv] as const,
    out: [dv, du] as const,
    from: from * long,
    to: to * long,
    low,
    high,
  }));
});

/** The four corners, `proud` before the wall and `grow` larger all around. */
function corners(s: Screen, proud: number, grow = 0): [V3, V3, V3, V3] {
  const put = (along: number, y: number): V3 => [
    s.at[0] + s.along[0] * along + s.out[0] * proud,
    y,
    s.at[1] + s.along[1] * along + s.out[1] * proud,
  ];
  return [
    put(s.from - grow, s.low - grow),
    put(s.to + grow, s.low - grow),
    put(s.to + grow, s.high + grow),
    put(s.from - grow, s.high + grow),
  ];
}

/** The middle of the picture that has the screen's shape. */
function uvs(s: Screen, pick: number): [P2, P2, P2, P2] {
  const shape = (s.to - s.from) / (s.high - s.low);
  const cells = shape < 0.85 ? TALL : shape < 1.6 ? SQUARE : WIDE;
  const [x, y, w, h]: Cell = cells[pick % cells.length]!;
  const [wide, high] = [Math.min(w, h * shape), Math.min(h, w / shape)];
  const [u0, v0] = [(x + (w - wide) / 2) / 1024, (y + (h - high) / 2) / 1024];
  const [u1, v1] = [u0 + wide / 1024, v0 + high / 1024];
  return [
    [u0, v1],
    [u1, v1],
    [u1, v0],
    [u0, v0],
  ];
}

/** The screens of one group as they look in one of its frames. */
export function screensMesh(group: number, frame: number): MeshData {
  const shape = new Shape();
  SCREENS.forEach((s, i) => {
    if (i % GROUPS.length === group) shape.face(corners(s, 0.4), uvs(s, i * 7 + frame * 5));
  });
  return shape.build();
}

/** The steps: from the pavement south of the booth up over its roof; `v`, height, west and east edge. */
const STEPS: readonly (readonly [number, number, number, number])[] = [
  [101, 0.2, -30.6, -19.4],
  [112, 5.4, -30.8, -19.4],
  [130.8, 8.2, -35.6, -19.4],
];
/** Where the steps are at `v`. */
function step(v: number): [number, number, number] {
  const i = v < STEPS[1]![0] ? 0 : 1;
  const [a, b] = [STEPS[i]!, STEPS[i + 1]!];
  const t = (v - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
}

function stairs(shape: Shape, count: number): void {
  const [first, last] = [STEPS[0]![0], STEPS.at(-1)![0]];
  for (let i = 0; i < count; i++) {
    const [v0, v1] = [
      first + ((last - first) * i) / count,
      first + ((last - first) * (i + 1)) / count,
    ];
    const [below] = step(v0);
    const [high, west, east] = step(v1);
    const outline: P2[] = [
      [west, -v0],
      [east, -v0],
      [east, -v1],
      [west, -v1],
    ];
    shape.flat(outline, high);
    shape.face([
      [west, below, -v0],
      [east, below, -v0],
      [east, high, -v0],
      [west, high, -v0],
    ]);
    for (const [x, out] of [
      [west, -1],
      [east, 1],
    ] as const)
      shape.facing(
        [
          [x, -3, -v0],
          [x, high, -v0],
          [x, high, -v1],
          [x, -3, -v1],
        ],
        [out, 0, 0],
      );
  }
  const [high, west, east] = step(last);
  shape.face([
    [east, -3, -last],
    [west, -3, -last],
    [west, high, -last],
    [east, high, -last],
  ]);
}

/** The profile of a ball of radius `r` about `y`, for `lathe`. */
const round = (y: number, r: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * Math.PI - Math.PI / 2;
    return [y + Math.sin(a) * r, Math.max(Math.cos(a) * r, 0.05)];
  });

/** Broadway, closed to cars: metres east, uptown, and the ground over `at`. */
const PLAZA: readonly V3[] = [
  [-52, 139, 0.1],
  [-43.5, 104, -0.1],
  [-35, 69, -0.2],
  [-23, -3, -0.2],
  [-12, -20, -0.1],
  [6, -26, 0],
  [9, -93, 0.5],
  [14, -131, 1],
  [19, -169, 1.4],
  [24, -182, 1.5],
];

function paving(shape: Shape): void {
  for (let i = 1; i < PLAZA.length; i++) {
    const [[a, v, g], [b, w, h]] = [PLAZA[i - 1]!, PLAZA[i]!];
    shape.face([
      [a - 6.5, g + 0.35, -v],
      [b - 6.5, h + 0.35, -w],
      [b + 6.5, h + 0.35, -w],
      [a + 6.5, g + 0.35, -v],
    ]);
  }
}

/** The pole on One Times Square where the map has it, and the ball of lamps on it. */
function ball(kit: Parameters<Model["build"]>[0]): void {
  const [x, z] = [15.3, 238.6];
  kit.both("steelPale").bar([x, 110, z], [x, 134, z], 0.9, 0.9, true);
  kit.near("chrome").lathe([x, 0, z], round(135.8, 2.3, 8), 14);
  kit.far("chrome").lathe([x, 0, z], round(135.8, 2.3, 4), 6);
  for (let i = -2; i <= 2; i++) {
    const [y, r] = [Math.sin(i * 0.5) * 2.45, Math.cos(i * 0.5) * 2.45];
    for (let k = 0; k < 12; k++) {
      const a = ((k + (i & 1) / 2) / 12) * Math.PI * 2;
      kit
        .both("lineLamp")
        .lamp([x + Math.cos(a) * r, 135.8 + y, z + Math.sin(a) * r], 0.2, i === 0 ? 0 : 3);
    }
  }
}

const GLOWS: readonly (readonly [number, number])[] = [
  // v, then where between pink and blue
  [-228, 0.1],
  [-160, 0.7],
  [-80, 0.35],
  [0, 0.9],
  [80, 0.2],
  [150, 0.6],
];
/** Strength of each of them: a colour at one metre. */
const GLOW = 2500;

function live(engine: Engine, place: (local: V3) => V3): Part {
  const { surface: _layer, ...stuff } = STUFFS.screen;
  // By night the same pictures burn stronger: a material of its own, as a material cannot change.
  const materials = [1.1, NIGHT].map((glow) =>
    engine.addMaterial({
      ...(stuff as Material),
      emissive: [glow, glow, glow],
      layer: SURFACES["lm-screens"]!,
    }),
  );
  const at = place([0, 0, 0]);
  const [s, c] = [Math.sin(yawOf(timesSquare.bearing)), Math.cos(yawOf(timesSquare.bearing))];
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, ...at, 1]));
  const instances = new Uint32Array([0]);
  /** Group, then frame, then day and night. */
  const groups = GROUPS.map((_seconds, group) =>
    Array.from({ length: FRAMES }, (_, frame) => {
      const mesh = engine.addMesh(screensMesh(group, frame));
      return materials.map((material, night) => {
        const batch = engine.addBatch({
          mesh,
          material,
          transforms,
          instances,
          castsShadow: false,
        });
        batch.visible = frame === 0 && night === 0;
        return batch;
      });
    }),
  );
  const lights = GLOWS.map(([v]) => ({
    kind: LightKind.point,
    position: place([-12, 14, -v]),
    direction: [0, -1, 0] as V3,
    color: [0, 0, 0] as [number, number, number],
    range: 90,
    noAir: true,
  }));
  return {
    update(_dt, time) {
      const night = engine.environment.lamps > 0.5 ? 1 : 0;
      for (let g = 0; g < groups.length; g++) {
        const frames = groups[g]!;
        const now = Math.floor(time / GROUPS[g]!) % FRAMES;
        for (let f = 0; f < FRAMES; f++)
          for (let n = 0; n < 2; n++) frames[f]![n]!.visible = f === now && n === night;
      }
      const eye = engine.camera.position;
      if (!night || Math.hypot(eye[0]! - at[0], eye[2]! - at[2]) > 1500) return;
      for (let i = 0; i < lights.length; i++) {
        const light = lights[i]!;
        const t = 0.5 + 0.5 * Math.sin(time * 0.7 + GLOWS[i]![1] * 6.3);
        light.color[0] = GLOW * (1 - 0.75 * t);
        light.color[1] = GLOW * (0.25 + 0.3 * t);
        light.color[2] = GLOW * (0.4 + 0.6 * t);
        addLight(engine.lights, light);
      }
    },
  };
}

export const timesSquare: Model = {
  id: "times-square",
  at: [-1296, 14.7, -3118],
  bearing: 29,
  build(kit) {
    for (const s of SCREENS) kit.both("black").face(corners(s, 0.22, 0.35));
    stairs(kit.near("floodRed"), 27);
    stairs(kit.far("floodRed"), 3);
    for (const x of [-19.6, -30.6])
      kit.near("lineWhite").line(
        [
          [x, step(112)[0] + 1.1, -112],
          [x, step(130.8)[0] + 1.1, -130.8],
        ],
        0.05,
      );
    paving(kit.near("plaza"));
    ball(kit);
  },
  live,
};
