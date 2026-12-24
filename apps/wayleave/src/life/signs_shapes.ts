/**
 * The meshes of signals, signs and highway furniture: flat colours per vertex, as `postMesh` does. x is where a
 * face looks, y up, z right of that: who reads a sign has -z on his right.
 */
import { finish, srgb } from "./lamps_place";
import { HEAD_AT, MAST_AT, RAIL, REACH, SHAPE } from "./signs_place";

type P = readonly [number, number, number];
/** z and y in the plane of a face. */
type Flat = readonly (readonly [number, number])[];

const steel = srgb(138, 144, 150);
const grey = srgb(120, 124, 128);
const dark = srgb(22, 24, 26);
const white = srgb(238, 240, 240);
const red = srgb(196, 24, 30);
const blue = srgb(16, 74, 170);
const yellow = srgb(245, 190, 15);
/** Signs throw the light of head lamps back: a little of it by night. */
const sheet = finish(110, 0, 24);
const metal = finish(120, 140, 0);
const matt = finish(150, 0, 0);

function builder() {
  const values: number[] = [];
  const words: [number, number][] = [];
  const indices: number[] = [];
  /** Corners counter-clockwise seen from where `n` points. */
  const face = (corners: readonly P[], n: P, colour: number, look: number) => {
    const first = words.length;
    for (const p of corners) {
      values.push(...p, ...n, 0, 0);
      words.push([colour, look]);
    }
    for (let i = 2; i < corners.length; i++) indices.push(first, first + i - 1, first + i);
  };
  const box = (min: P, max: P, colour: number, look: number) => {
    for (let axis = 0; axis < 3; axis++)
      for (const side of [0, 1]) {
        const u = (axis + 1) % 3;
        const v = (axis + 2) % 3;
        const corners = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([a, b]) => {
          const p: [number, number, number] = [0, 0, 0];
          p[axis] = side ? max[axis]! : min[axis]!;
          p[u] = (side ? a : b) ? max[u]! : min[u]!;
          p[v] = (side ? b : a) ? max[v]! : min[v]!;
          return p;
        });
        const n: [number, number, number] = [0, 0, 0];
        n[axis] = side ? 1 : -1;
        face(corners, n, colour, look);
      }
  };
  /** A convex shape standing at `x`, seen from +x, or from -x. */
  const plate = (x: number, shape: Flat, colour: number, look = sheet, ahead = true) => {
    let area = 0;
    shape.forEach(([z, y], i) => {
      const [z1, y1] = shape[(i + 1) % shape.length]!;
      area += z * y1 - z1 * y;
    });
    // Seen from +x, z runs to the left.
    const turned = area < 0 === ahead ? shape : shape.toReversed();
    face(
      turned.map(([z, y]) => [x, y, z] as const),
      [ahead ? 1 : -1, 0, 0],
      colour,
      look,
    );
  };
  const mesh = () => {
    const vertices = new Float32Array(values);
    const bits = new Uint32Array(vertices.buffer);
    words.forEach((w, i) => bits.set(w, i * 8 + 6));
    return { vertices, indices: new Uint32Array(indices) };
  };
  return { box, plate, mesh };
}
type Builder = ReturnType<typeof builder>;

/** A regular shape of `n` corners around height `y`; `turn` in turns, 0 has a corner on top. */
const round = (n: number, r: number, y: number, turn = 0, z = 0): Flat =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n + turn) * Math.PI * 2;
    return [z + r * Math.sin(a), y + r * Math.cos(a)] as const;
  });
const rect = (z0: number, y0: number, z1: number, y1: number): Flat => [
  [z0, y0],
  [z1, y0],
  [z1, y1],
  [z0, y1],
];

/** The post of a sign, up to `top`, behind its face. */
const stick = (b: Builder, top: number) =>
  b.box([-0.072, 0, -0.03], [-0.012, top, 0.03], steel, metal);
/** A face: its grey back, then layers one before the other. */
const layers = (b: Builder, shapes: readonly (readonly [Flat, number])[]) => {
  b.plate(-0.008, shapes[0]![0], grey, metal, false);
  shapes.forEach(([shape, colour], i) => b.plate(i * 0.005, shape, colour));
};

/** Down: a corner at the bottom. */
const giveWay = (b: Builder, y: number) =>
  layers(b, [
    [round(3, 0.56, y, 0.5), white],
    [round(3, 0.53, y, 0.5), red],
    [round(3, 0.31, y, 0.5), white],
  ]);

function signals(wide: number | null): Builder {
  const b = builder();
  const top = wide === null ? HEAD_AT + 0.4 : MAST_AT + 0.75;
  b.box([-0.3, 0, -0.07], [-0.16, top, 0.07], steel, metal);
  b.box([-0.16, HEAD_AT - 0.04, -0.05], [-0.1, HEAD_AT + 0.04, 0.05], dark, matt);
  if (wide !== null) {
    b.box([-0.28, top - 0.14, 0], [-0.18, top, wide + 0.3], steel, metal);
    b.box([-0.2, MAST_AT + 0.45, wide - 0.03], [-0.14, top - 0.1, wide + 0.03], steel, metal);
  }
  return b;
}

/** Lenses of a head from the top: red, amber, green. */
const LENS_AT = [0.3, 0, -0.3] as const;

function head() {
  const b = builder();
  // The white-edged board behind, then the black case.
  b.box([-0.12, -0.62, -0.28], [-0.09, 0.62, 0.28], white, sheet);
  b.plate(-0.088, rect(-0.24, -0.58, 0.24, 0.58), dark, matt);
  b.box([-0.09, -0.48, -0.17], [0.09, 0.48, 0.17], dark, matt);
  const off = [srgb(78, 18, 16), srgb(76, 52, 10), srgb(8, 58, 38)];
  LENS_AT.forEach((y, i) => {
    b.plate(0.093, round(10, 0.115, y), off[i]!, matt);
    b.box([0.09, y + 0.118, -0.13], [0.2, y + 0.14, 0.13], dark, matt);
  });
  return b.mesh();
}

function walk() {
  const b = builder();
  b.box([-0.16, 2.02, -0.14], [0.06, 2.62, 0.14], dark, matt);
  b.plate(0.063, round(8, 0.085, 2.46), srgb(70, 18, 16), matt);
  b.plate(0.063, round(8, 0.085, 2.18), srgb(8, 54, 36), matt);
  return b.mesh();
}

/** A length of guard rail along x, rising `rise` a metre: instances stand level, so the mesh leans. */
function rail(rise: number) {
  const b = builder();
  const half = RAIL / 2;
  b.box([-half - 0.04, 0, -0.05], [-half + 0.04, 0.72, 0.05], grey, metal);
  // A wave: two ridges and the web between.
  for (const y of [0.47, 0.67]) b.box([-half, y, -0.085], [half, y + 0.09, 0.085], steel, metal);
  b.box([-half, 0.56, -0.04], [half, 0.67, 0.04], grey, metal);
  const mesh = b.mesh();
  const { vertices } = mesh;
  for (let at = 0; at < vertices.length; at += 8) vertices[at + 1]! += rise * vertices[at]!;
  return mesh;
}

const STEP = 0.025;
const STEEPEST = 4;
/** Which of `railMeshes` rises most nearly by `rise`. */
export const tiltOf = (rise: number): number =>
  Math.max(-STEEPEST, Math.min(STEEPEST, Math.round(rise / STEP))) + STEEPEST;
export const railMeshes = () =>
  Array.from({ length: 2 * STEEPEST + 1 }, (_, i) => rail((i - STEEPEST) * STEP));

/** In `SHAPE`'s order. */
export function signMeshes() {
  const meshes: ReturnType<Builder["mesh"]>[] = [];
  const make = (shape: number, draw: (b: Builder) => void) => {
    const b = builder();
    draw(b);
    meshes[shape] = b.mesh();
  };
  meshes[SHAPE.post] = signals(null).mesh();
  meshes[SHAPE.mast] = signals(REACH[0]).mesh();
  meshes[SHAPE.mastWide] = signals(REACH[1]).mesh();
  meshes[SHAPE.head] = head();
  meshes[SHAPE.walk] = walk();
  make(SHAPE.giveWay, (b) => {
    stick(b, 2.4);
    giveWay(b, 2.2);
  });
  make(SHAPE.stop, (b) => {
    stick(b, 2.4);
    layers(b, [
      [round(8, 0.47, 2.2, 1 / 16), white],
      [round(8, 0.43, 2.2, 1 / 16), red],
      // The word, as a bar.
      [rect(-0.28, 2.13, 0.28, 2.27), white],
    ]);
  });
  make(SHAPE.round, (b) => {
    stick(b, 2.75);
    giveWay(b, 2.7);
    layers(b, [
      [round(16, 0.34, 1.9), white],
      [round(16, 0.31, 1.9), blue],
    ]);
    // Three arrows going round, against the clock.
    for (let k = 0; k < 3; k++) {
      const at = (turn: number, r: number): readonly [number, number] => {
        const a = (k / 3 + turn) * Math.PI * 2;
        return [r * Math.sin(a), 1.9 + r * Math.cos(a)];
      };
      for (const t of [0, 0.07])
        b.plate(0.012, [at(t, 0.21), at(t, 0.14), at(t + 0.07, 0.14), at(t + 0.07, 0.21)], white);
      b.plate(0.012, [at(0.14, 0.25), at(0.14, 0.1), at(0.23, 0.175)], white);
    }
  });
  make(SHAPE.priority, (b) => {
    stick(b, 2.4);
    layers(b, [
      [round(4, 0.43, 2.2), white],
      [round(4, 0.39, 2.2), dark],
      [round(4, 0.37, 2.2), white],
      [round(4, 0.28, 2.2), yellow],
    ]);
  });
  make(SHAPE.oneWay, (b) => {
    stick(b, 2.3);
    layers(b, [
      [rect(-0.52, 2.02, 0.52, 2.38), white],
      [rect(-0.49, 2.05, 0.49, 2.35), blue],
      // To the reader's left, which is along the road.
      [rect(-0.4, 2.15, 0.2, 2.25), white],
    ]);
    b.plate(
      0.014,
      [
        [0.2, 2.31],
        [0.2, 2.09],
        [0.43, 2.2],
      ],
      white,
    );
  });
  make(SHAPE.crossing, (b) => {
    stick(b, 2.4);
    layers(b, [
      [rect(-0.37, 1.83, 0.37, 2.57), white],
      [rect(-0.35, 1.85, 0.35, 2.55), blue],
      [
        [
          [-0.31, 1.93],
          [0.31, 1.93],
          [0, 2.5],
        ],
        white,
      ],
    ]);
    // Somebody walking.
    b.plate(0.013, round(8, 0.038, 2.34), dark);
    b.plate(0.013, rect(-0.035, 2.13, 0.035, 2.3), dark);
    for (const side of [-1, 1])
      b.plate(
        0.013,
        [
          [0, 2.16],
          [side * 0.045, 2.14],
          [side * 0.12, 1.99],
          [side * 0.07, 1.99],
        ],
        dark,
      );
  });
  make(SHAPE.chevrons, (b) => {
    for (const z of [-0.6, 0.6]) b.box([-0.07, 0, z - 0.03], [-0.012, 0.8, z + 0.03], steel, metal);
    layers(b, [[rect(-0.9, 0.65, 0.9, 1.25), dark]]);
    // Pointing to the reader's right.
    for (const z of [-0.4, 0.1, 0.6]) {
      b.plate(
        0.006,
        [
          [z + 0.05, 1.21],
          [z - 0.15, 1.21],
          [z - 0.4, 0.95],
          [z - 0.2, 0.95],
        ],
        white,
      );
      b.plate(
        0.006,
        [
          [z - 0.2, 0.95],
          [z - 0.4, 0.95],
          [z - 0.15, 0.69],
          [z + 0.05, 0.69],
        ],
        white,
      );
    }
  });
  meshes[SHAPE.rail] = rail(0);
  make(SHAPE.marker, (b) => {
    b.box([-0.05, 0, -0.06], [0.05, 0.75, 0.06], white, sheet);
    b.box([-0.052, 0.75, -0.062], [0.052, 0.93, 0.062], dark, matt);
    b.box([-0.05, 0.93, -0.06], [0.05, 1, 0.06], white, sheet);
    b.plate(0.056, rect(-0.025, 0.77, 0.025, 0.91), white, finish(80, 0, 60));
  });
  make(SHAPE.gantry, (b) => {
    const out = 11.9;
    for (const z of [-out, out]) b.box([-0.2, 0, z - 0.16], [0.16, 7.3, z + 0.16], steel, metal);
    for (const y of [5.9, 7.1]) b.box([-0.14, y, -out], [0.1, y + 0.14, out], steel, metal);
    // One board for each way, each read from its own side.
    for (const way of [1, -1]) {
      const x = way > 0 ? 0.13 : -0.17;
      const span = (z0: number, y0: number, z1: number, y1: number) =>
        rect(-way * z0, y0, -way * z1, y1);
      b.plate(x, span(1.6, 5.4, 9.4, 7.8), white, sheet, way > 0);
      b.plate(x + way * 0.006, span(1.7, 5.5, 9.3, 7.7), blue, sheet, way > 0);
      for (const [y, from, to] of [
        [7.15, 2.3, 7.4],
        [6.5, 2.3, 6.2],
        [5.85, 2.3, 8.1],
      ] as const)
        b.plate(x + way * 0.012, span(from, y, to, y + 0.26), white, sheet, way > 0);
      b.plate(-x, span(1.6, 5.4, 9.4, 7.8), grey, metal, way < 0);
    }
  });
  return meshes;
}

/** What shines: the three lenses of a head, then those of the small one for walkers, red and green. */
export function lensMeshes() {
  const lit = [srgb(255, 36, 24), srgb(255, 170, 10), srgb(20, 255, 150)];
  const shine = finish(90, 0, 255);
  return [
    ...LENS_AT.map((y, i) => {
      const b = builder();
      b.plate(0.098, round(10, 0.118, y), lit[i]!, shine);
      return b.mesh();
    }),
    ...(
      [
        [2.46, lit[0]!],
        [2.18, lit[2]!],
      ] as const
    ).map(([y, colour]) => {
      const b = builder();
      b.plate(0.068, round(8, 0.09, y), colour, shine);
      return b.mesh();
    }),
  ];
}
