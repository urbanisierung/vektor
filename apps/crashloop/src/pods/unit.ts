/**
 * The meshes of a pod: a glass toaster oven that slides into a seat of a cabinet. Origin in the middle
 * of its foot. The company sells toast as a service, so every pod toasts one slice, and it shows.
 */
import { Mesher, type V3 } from "@vektor/shell";
import { boxes, sculpt } from "../machines/shapes";

export const UNIT = { width: 0.58, height: 0.62, depth: 0.6 } as const;
const [W, H, D] = [UNIT.width / 2, UNIT.height, UNIT.depth / 2];
/** Lower edge and upper edge of the window. */
const [SILL, LINTEL] = [0.165, 0.555];
const WALL = 0.022;

/** Enamel body, open at the window. */
export const BODY = boxes(
  [[-W + WALL, H / 2, 0], [WALL, H / 2, D], 0.012],
  [[W - WALL, H / 2, 0], [WALL, H / 2, D], 0.012],
  [[0, (LINTEL + H) / 2, 0], [W - WALL, (H - LINTEL) / 2, D], 0.012],
  [[0, SILL / 2 + 0.01, 0], [W - WALL, SILL / 2 - 0.01, D], 0.012],
);
/** Inside, feet, and the plate behind the wires. */
export const LINER = boxes(
  [
    [0, (SILL + LINTEL) / 2, -D + 0.03],
    [W - 2 * WALL, (LINTEL - SILL) / 2, 0.01],
  ],
  [
    [0, SILL + 0.004, -0.01],
    [W - 2 * WALL, 0.004, D - 0.03],
  ],
  ...([-1, 1] as const).flatMap((x) =>
    ([-1, 1] as const).map(
      (z) =>
        [
          [x * (W - 0.05), 0.006, z * (D - 0.06)],
          [0.03, 0.012, 0.03],
        ] as [V3, V3],
    ),
  ),
);

/** Window frame, handle, dial and the grid that the slice stands on. */
export const TRIM = sculpt((m) => {
  const z = D + 0.004;
  const r = 0.008;
  const x = W - 0.04;
  for (const y of [SILL + 0.012, LINTEL - 0.012])
    m.pipe(
      [
        [-x, y, z],
        [x, y, z],
      ],
      r,
      8,
    );
  for (const s of [-x, x])
    m.pipe(
      [
        [s, SILL + 0.012, z],
        [s, LINTEL - 0.012, z],
      ],
      r,
      8,
    );
  // Handle.
  m.pipe(
    [
      [-0.12, SILL + 0.03, z],
      [-0.12, SILL + 0.03, z + 0.035],
      [0.12, SILL + 0.03, z + 0.035],
      [0.12, SILL + 0.03, z],
    ],
    0.0085,
    8,
  );
  for (let i = 0; i < 9; i++) {
    const at = -0.2 + i * 0.05;
    m.pipe(
      [
        [at, SILL + 0.03, -D + 0.05],
        [at, SILL + 0.03, D - 0.03],
      ],
      0.003,
      5,
    );
  }
});

/** Heating wires at the back and above, in one go up and down. */
export const COILS = sculpt((m) => {
  const wire = (along: (t: number, side: number) => V3, rows: number): void => {
    const path: V3[] = [];
    for (let i = 0; i < rows; i++) {
      const s = i % 2 ? 1 : -1;
      path.push(along(i / (rows - 1), -s), along(i / (rows - 1), s));
    }
    m.pipe(path, 0.0055, 6);
  };
  const x = W - 0.065;
  wire((t, s) => [s * x, SILL + 0.06 + t * (LINTEL - SILL - 0.1), -D + 0.055], 7);
  wire((t, s) => [s * x, LINTEL - 0.025, -D + 0.12 + t * (2 * D - 0.2)], 6);
}, 60);

export const GLASS = boxes([
  [0, (SILL + LINTEL) / 2, D - 0.006],
  [W - 0.045, (LINTEL - SILL) / 2 - 0.01, 0.003],
]);

/** The light over the window, and its two repeaters on the sides: seen from the end of the hall. */
export const STRIP = boxes(
  [[0, (LINTEL + H) / 2, D], [W - 0.055, 0.0115, 0.006], 0.004],
  [
    [-W, 0.4, D - 0.08],
    [0.004, 0.14, 0.012],
  ],
  [
    [W, 0.4, D - 0.08],
    [0.004, 0.14, 0.012],
  ],
);

/** Name plate under the window. */
export const PLATE = boxes([[0, 0.085, D + 0.002], [W - 0.055, 0.052, 0.004], 0.003]);

/** Outline of a slice of bread, in units of its half width. */
const SLICE: readonly (readonly [number, number])[] = (() => {
  const points: [number, number][] = [
    [-0.82, 0],
    [0.82, 0],
    [0.88, 0.08],
    [0.86, 1.05],
  ];
  // Two bumps with a dent between them.
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    const x = Math.cos(a);
    points.push([x, 1.22 + 0.48 * Math.sin(a) ** 0.7 - 0.06 * Math.exp(-((x / 0.25) ** 2))]);
  }
  points.push([-0.86, 1.05], [-0.88, 0.08]);
  return points;
})();
const outline = (z: number, g: number): V3[] =>
  SLICE.map(([x, y]) => [x * 0.155 * g, (0.75 + (y - 0.75) * g) * 0.155, z]);
const slice = (grow: number, half: number) => (m: Mesher) => {
  // Rounded towards both faces.
  m.grid(
    [
      outline(half, grow * 0.96),
      outline(half * 0.6, grow),
      outline(-half * 0.6, grow),
      outline(-half, grow * 0.96),
    ].map((r) => r.toReversed()),
    true,
  );
  m.face(outline(half, grow * 0.96), [0, 0, 1]);
  m.face(outline(-half, grow * 0.96), [0, 0, -1]);
};
/** Foot at the origin. */
export const CRUST = sculpt(slice(1, 0.032), 50);
export const CRUMB = sculpt(slice(0.87, 0.0345), 30);
/** Where the slice stands. */
export const SLICE_AT = [0, SILL + 0.035, 0.02] as const;

/** Moving box for a pod that has to go: open top with flaps, and its lid. */
export const CARTON = sculpt((m) => {
  const [w, h, d] = [W + 0.012, H * 0.98, D + 0.012];
  m.box([0, h / 2, 0], [w, h / 2, d], 0.004);
}, 0);
export const CARTON_TAPE = boxes(
  [
    [0, H * 0.98, 0],
    [0.03, 0.003, D + 0.014],
  ],
  [
    [0, H * 0.86, D + 0.013],
    [0.03, H * 0.12, 0.002],
  ],
);

/** The place of a pod that nobody has room for: twelve edges. */
export const EDGES = sculpt((m) => {
  const r = 0.004;
  const [w, d] = [W - 0.01, D - 0.01];
  const [y0, y1] = [0.012, H - 0.01];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      m.pipe(
        [
          [a * w, y0, b * d],
          [a * w, y1, b * d],
        ],
        r,
        5,
      );
      m.pipe(
        [
          [-w, a < 0 ? y0 : y1, b * d],
          [w, a < 0 ? y0 : y1, b * d],
        ],
        r,
        5,
      );
      m.pipe(
        [
          [a * w, b < 0 ? y0 : y1, -d],
          [a * w, b < 0 ? y0 : y1, d],
        ],
        r,
        5,
      );
    }
});
