/**
 * Chrysler Building, 1930. White brick with grey bands; winged radiator caps at the 31st floor, eagles at the 61st; the crown of seven
 * stainless arches on each side, one above the other, with triangular windows; the needle reaches 319 m.
 */
import type { Kit, Model } from "./kit/model";
import { cut, type Outline, type P2, rect, type V3 } from "./kit/shape";

/** The middle of the tower. */
const X = 1.6;
const Z = 1.8;
/** The base and its first setback, with a light court in the front. */
const court = (x0: number, x1: number, z0: number, z1: number): P2[] => [
  [x0, z0],
  [-12, z0],
  [-12, -17],
  [15, -17],
  [15, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const TIERS: readonly (readonly [number, number, Outline])[] = [
  [-3, 50, court(-30.5, 33.3, -29, 34)],
  [50, 70, court(-24.9, 27.4, -23, 28)],
  [70, 90, rect(1.3, 2.5, 46.6, 44.6)],
  [90, 118, rect(X, 2.3, 35, 39.6)],
  [118, 199, cut(X, Z, 29, 35, 6, true)],
  [199, 230, cut(X, Z, 25.5, 27, 5, true)],
  [230, 240, rect(X, Z, 23.4, 23.4)],
];
/** The corners of the shaft, set back a little and striped. */
const CORNERS = [
  { from: 118, to: 198.3, w: 29, d: 35, c: 6 },
  { from: 199, to: 229.3, w: 25.5, d: 27, c: 5 },
] as const;

/**
 * Half width, springing and apex of the crown's arches. Each stands back from the one below, by more the higher it is, so that the
 * crown swells out like a pointed arch.
 */
const ARCHES = [
  [11.7, 240, 251],
  [11, 247.5, 259.5],
  [10, 255, 267],
  [8.7, 262.5, 273.8],
  [7.1, 269.5, 279.8],
  [5.2, 276, 284.8],
  [3.2, 281.5, 289],
] as const;

/** A point of an arch, from the right foot (0) over the apex to the left (1). */
function rim(k: number, t: number): P2 {
  const [w, spring, apex] = ARCHES[k]!;
  const a = t * Math.PI;
  return [Math.cos(a) * w, spring + Math.sin(a) ** 0.9 * (apex - spring)];
}
/** Height of arch k above x. */
function over(k: number, x: number): number {
  const [w, spring, apex] = ARCHES[k]!;
  const c = Math.min(1, Math.abs(x) / w);
  return spring + Math.sqrt(1 - c * c) ** 0.9 * (apex - spring);
}
/** The arch drawn in by `inset` metres, as a path `proud` before its gable. */
const bow = (k: number, n: number, inset: number, proud: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const [w, spring, apex] = ARCHES[k]!;
    const [x, y] = rim(k, i / n);
    return [
      (x * (w - inset)) / w,
      spring + ((y - spring) * (apex - spring - inset)) / (apex - spring),
      -w - proud,
    ];
  });

/** Triangles that point outwards like rays, in what one sees of an arch above the one before it. */
function rays(kit: Kit, k: number): void {
  const [w, spring] = ARCHES[k]!;
  const windows = kit.both("lampWindow");
  const count = [7, 7, 7, 6, 5, 4, 3][k]!;
  const middle = spring - 5;
  for (let i = 0; i < count; i++) {
    const t = 0.15 + (0.7 * i) / (count - 1);
    const [tx, ty] = rim(k, t);
    const [dx, dy] = [tx, ty - middle];
    const l = Math.hypot(dx, dy);
    const tip: P2 = [tx - (dx / l) * 1.4, ty - (dy / l) * 1.4];
    const room = k === 0 ? 5.5 : tip[1] - over(k - 1, tip[0]);
    const long = Math.max(1.8, Math.min(5, room * 0.95));
    const half = Math.min(1.25, (w * 1.5) / count);
    const [bx, by] = [tip[0] - (dx / l) * long, tip[1] - (dy / l) * long];
    windows.facing(
      [
        [tip[0], tip[1], -w - 0.12],
        [bx - (dy / l) * half, by + (dx / l) * half, -w - 0.12],
        [bx + (dy / l) * half, by - (dx / l) * half, -w - 0.12],
      ],
      [0, 0, -1],
    );
  }
}

function crown(kit: Kit): void {
  const middle: V3 = [X, 0, Z];
  for (let q = 0; q < 4; q++) {
    const yaw = (q * Math.PI) / 2;
    ARCHES.forEach(([w], k) => {
      const foot = k === 0 ? 239 : ARCHES[k - 1]![1];
      for (const [shape, n] of [
        [kit.near("chrome"), 20],
        [kit.far("chrome"), 5],
      ] as const) {
        shape.place(middle, yaw);
        const curve = Array.from({ length: n + 1 }, (_, i) => rim(k, i / n));
        // The gable, and its vault back to the groins.
        shape.facing(
          [[-w, foot, -w], [w, foot, -w], ...curve.map(([x, y]): V3 => [x, y, -w])],
          [0, 0, -1],
        );
        shape.grid([
          curve.map(([x, y]): V3 => [x, y, -w]),
          curve.map(([x, y]): V3 => [x, y, -Math.abs(x)]),
        ]);
        shape.place();
      }
      // Ribs of bright steel round every arch, a shadow under them.
      kit
        .near("steelWhite")
        .place(middle, yaw)
        .bars(bow(k, 20, 0.1, 0.2), 0.5, 0.55)
        .place();
      kit
        .far("steelWhite")
        .place(middle, yaw)
        .bars(bow(k, 4, 0.2, 0.2), 0.6, 0.6)
        .place();
      kit
        .near("steelDark")
        .place(middle, yaw)
        .bars(bow(k, 20, 0.7, 0.04), 0.1, 0.4)
        .place();
      kit
        .near("steelPale")
        .place(middle, yaw)
        .bars(bow(k, 20, 1.1, 0.08), 0.15, 0.2)
        .place();
      kit.both("lampWindow").place(middle, yaw);
      rays(kit, k);
      kit.both("lampWindow").place();
    });
  }
  // The needle, faintly lit at night.
  for (const [shape, sides] of [
    [kit.near("floodChrome"), 8],
    [kit.far("floodChrome"), 4],
  ] as const)
    shape.lathe(
      middle,
      [
        [283, 2.5],
        [291, 1.6],
        [291, 1.25],
        [303, 0.75],
        [319, 0.12],
      ],
      sides,
    );
  for (const y of [293, 299, 305, 311])
    kit.both("lineLamp").lamp([X, y, Z + 1.35 - (y - 291) / 22], 0.12);
  kit.both("lineLampRed").lamp([X, 319.4, Z], 0.35);
}

function diagonal(q: number): V3 {
  const a = Math.PI / 4 + (q * Math.PI) / 2;
  return [Math.cos(a), 0, Math.sin(a)];
}

/** The winged caps of a car's radiator, and the eagles' heads: both look out along the diagonals. */
function figures(kit: Kit): void {
  for (let q = 0; q < 4; q++) {
    const u = diagonal(q);
    const [sx, sz] = [Math.sign(u[0]), Math.sign(u[2])];
    const cap: V3 = [X + sx * 16.4, 118, 2.3 + sz * 18.7];
    kit.near("chrome").lathe(
      cap,
      [
        [0, 1.6],
        [1.2, 1],
        [3, 1.4],
        [4.4, 2.6],
        [5, 2.2],
        [5.4, 0.6],
      ],
      10,
    );
    // A pair of wings, one along each face.
    for (const side of [
      [sx, 0, 0],
      [0, 0, sz],
    ] as const)
      kit.both("chrome").plate(
        [
          [0, 2.8],
          [3, 3.6],
          [6.5, 6.6],
          [5, 6.2],
          [5.6, 7.4],
          [3, 5.8],
          [0, 5.2],
        ],
        [],
        cap,
        side,
        [0, 1, 0],
        0.5,
      );
    // The eagle's neck and hooked beak.
    const root: V3 = [X + sx * 8, 229, Z + sz * 8.6];
    const head: V3 = [root[0] + u[0] * 9, 229.6, root[2] + u[2] * 9];
    kit.near("chrome").bar(root, head, 1.5, 2, true);
    kit.near("chrome").plate(
      [
        [-1, -1],
        [0.8, -1.1],
        [2.6, -0.4],
        [3, -2],
        [3.4, 0],
        [2, 1.2],
        [-1, 1.2],
      ],
      [],
      head,
      u,
      [0, 1, 0],
      1.1,
    );
  }
}

export const chrysler: Model = {
  id: "chrysler",
  marks: [22],
  at: [-450.4, 12.5, -2401.2],
  bearing: 29,
  far: 2000,
  build(kit) {
    TIERS.forEach(([from, to, outline], i) => {
      kit.both("decoWhite").walls(outline, { from, to, top: false });
      kit.both("roof").flat(outline, to);
      outline.forEach((a, j) => {
        const b = outline[(j + 1) % outline.length]!;
        kit.near("marble").bar([a[0], to + 0.2, a[1]], [b[0], to + 0.2, b[1]], 0.6, 1.4, true);
        // Grey bands below the setbacks.
        if (i > 0)
          kit
            .near("graniteGrey")
            .bar([a[0], to - 2.4, a[1]], [b[0], to - 2.4, b[1]], 0.3, 1.5, true);
      });
    });
    for (const { from, to, w, d, c } of CORNERS)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const x = X + sx * (w / 2 - c / 2 - 0.55);
          const z = Z + sz * (d / 2 - c / 2 - 0.55);
          kit.both("decoWhite").walls(rect(x, z, c - 0.1, c - 0.1), { from, to });
          const [ex, ez] = [x + sx * (c / 2 + 0.1), z + sz * (c / 2 + 0.1)];
          for (let y = from + 2.5; y < to - 1; y += 3.7) {
            const band = kit.near("graniteGrey");
            band.facing(
              [
                [ex, y, z - c / 2],
                [ex, y, ez],
                [ex, y + 1.3, ez],
                [ex, y + 1.3, z - c / 2],
              ],
              [sx, 0, 0],
            );
            band.facing(
              [
                [x - c / 2, y, ez],
                [ex, y, ez],
                [ex, y + 1.3, ez],
                [x - c / 2, y + 1.3, ez],
              ],
              [0, 0, sz],
            );
          }
        }
    // Entrances in black granite and glass on the avenue.
    kit.near("graniteGrey").box([33.6, 8, 2.5], [0.6, 16, 14]);
    kit.near("glass").box([34.1, 7.5, 2.5], [0.4, 13, 9]);
    figures(kit);
    crown(kit);
  },
};
