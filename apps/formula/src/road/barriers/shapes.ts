/**
 * The parts of barriers. All in one frame: x along the barrier (to the right for who looks at it from the road),
 * y up from the ground, z away from the road; z = 0 is the line that cars hit. Metres.
 */
import { Mesh, type Point } from "./mesh";

/** Height of the three rails over the ground, and of one. */
export const RAILS = [0.04, 0.37, 0.7] as const;
export const RAIL = 0.31;
/** The crests of a rail: behind the line by the thickness of the joints on them. */
const CREST = 0.008;
/** (z behind the crest, y): the W, then over the top and down its back. */
export const profile = (lean: boolean): readonly (readonly [number, number])[] => {
  const front: [number, number][] = lean
    ? [
        [0.07, 0],
        [0, 0.07],
        [0.065, 0.155],
        [0, 0.24],
        [0.07, RAIL],
      ]
    : [
        [0.072, 0],
        [0, 0.05],
        [0, 0.095],
        [0.065, 0.155],
        [0, 0.215],
        [0, 0.26],
        [0.072, RAIL],
      ];
  // Nobody sees its back on a phone.
  return [
    ...front,
    ...(lean
      ? []
      : [
          [0.085, RAIL],
          [0.085, 0],
        ]),
  ].map(([z, y]) => [z! + CREST, y!] as const);
};

/** A hexagonal head facing the road, standing 4 mm proud of z. */
function head(mesh: Mesh, x: number, y: number, z: number): void {
  const hexagon = (at: number): Point[] =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (-i / 6) * Math.PI * 2;
      return [x + Math.cos(a) * 0.018, y + Math.sin(a) * 0.018, at] as const;
    });
  const [top, foot] = [hexagon(z - 0.004), hexagon(z)];
  mesh.face(...top);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    mesh.face(foot[i]!, foot[j]!, top[j]!, top[i]!);
  }
}

/** The plates over the lap joint of two panels. */
export function joint(lean: boolean): Mesh {
  const mesh = new Mesh();
  const front = profile(lean).slice(0, lean ? -1 : -2);
  for (const y of RAILS)
    for (let i = 1; i < front.length; i++) {
      const [a, b] = [front[i - 1]!, front[i]!];
      const [p, q] = [a[0] - 0.006, b[0] - 0.006];
      mesh.face(
        [0.16, y + a[1], p],
        [-0.16, y + a[1], p],
        [-0.16, y + b[1], q],
        [0.16, y + b[1], q],
      );
    }
  return mesh;
}

export function jointBolts(): Mesh {
  const mesh = new Mesh();
  for (const y of RAILS)
    for (const x of [-0.09, 0.09]) for (const h of [0.072, 0.238]) head(mesh, x, y + h, 0.002);
  return mesh;
}

/** The bolts in the valley that hold the rails to a post. */
export function postBolts(): Mesh {
  const mesh = new Mesh();
  for (const y of RAILS) head(mesh, 0, y + 0.155, CREST + 0.065);
  return mesh;
}

/** An I-beam behind the rails, with a block to each rail. */
export function post(detailed: boolean): Mesh {
  const mesh = new Mesh();
  if (!detailed) {
    mesh.box([-0.05, -0.35, 0.17], [0.05, 1.06, 0.27], "y-");
    return mesh;
  }
  mesh.box([-0.05, -0.35, 0.17], [0.05, 1.06, 0.182], "y-");
  mesh.box([-0.05, -0.35, 0.258], [0.05, 1.06, 0.27], "y-");
  mesh.box([-0.006, -0.35, 0.182], [0.006, 1.06, 0.258], "y-z-z+");
  for (const y of RAILS) mesh.box([-0.04, y + 0.08, 0.093], [0.04, y + 0.23, 0.17], "z+z-");
  return mesh;
}

/** The rounded end of the three rails at x = 0, turned back towards `way` (1 or -1 along x). */
export function nose(way: 1 | -1, lean: boolean): Mesh {
  const mesh = new Mesh();
  const shape = profile(lean);
  const radius = 0.1;
  const steps = lean ? 3 : 6;
  const at = (i: number, z: number, y: number): Point => {
    const a = (i / steps) * Math.PI;
    const r = radius - (z - CREST);
    return [way * Math.sin(a) * r, y, CREST + radius - Math.cos(a) * r];
  };
  for (const y of RAILS)
    for (let i = 0; i < steps; i++)
      for (let k = 1; k < shape.length; k++) {
        const [a, b] = [shape[k - 1]!, shape[k]!];
        const quad = [
          at(i + 1, a[0], y + a[1]),
          at(i, a[0], y + a[1]),
          at(i, b[0], y + b[1]),
          at(i + 1, b[0], y + b[1]),
        ];
        // The other way round is a mirror image: its faces turn.
        if (way > 0) mesh.face(...quad);
        else mesh.face(...quad.toReversed());
      }
  return mesh;
}

/** A tube gate across a marshals' opening. */
export function gate(): Mesh {
  const mesh = new Mesh();
  const z = 0.55;
  const bar = (a: [number, number], b: [number, number], r = 0.03): void =>
    mesh.tube([a[0], a[1], z], [b[0], b[1], z], r, 7);
  for (const x of [-0.74, 0.74]) bar([x, -0.2], [x, 1.12], 0.045);
  for (const y of [0.18, 0.62, 1.04]) bar([-0.74, y], [0.74, y]);
  bar([-0.74, 0.18], [0.74, 1.04], 0.022);
  for (const x of [-0.25, 0.25]) bar([x, 0.18], [x, 1.04], 0.018);
  return mesh;
}

/** One block of the concrete wall, `long` metres with its joint; 1 m high, chamfered. */
export function block(long = 4): Mesh {
  const mesh = new Mesh();
  const x = long / 2 - 0.012;
  const shape: [number, number][] = [
    [0.004, -0.3],
    [0.004, 0.9],
    [0.09, 1],
    [0.3, 1],
    [0.38, 0.93],
    [0.4, -0.3],
  ];
  for (let i = 1; i < shape.length; i++) {
    const [a, b] = [shape[i - 1]!, shape[i]!];
    mesh.face([x, a[1], a[0]], [-x, a[1], a[0]], [-x, b[1], b[0]], [x, b[1], b[0]]);
  }
  mesh.face(...shape.map(([z, y]) => [x, y, z] as const).toReversed());
  mesh.face(...shape.map(([z, y]) => [-x, y, z] as const));
  return mesh;
}

/** The drain holes at the foot of a block. */
export function drains(): Mesh {
  const mesh = new Mesh();
  for (const x of [-1.2, 1.2])
    mesh.face([x + 0.11, 0.015, 0], [x - 0.11, 0.015, 0], [x - 0.08, 0.09, 0], [x + 0.08, 0.09, 0]);
  return mesh;
}

/** The fence on the wall: straight up behind it, then bent towards the road, never past the line. */
const FOOT = 0.92;
const KNEE = 2.7;
const TOP = 3.4;
const BACK = 0.42;
const TIP = 0.05;
/** z of the fence at height y, in front of the posts. */
const lean = (y: number): number =>
  y <= KNEE ? BACK : BACK + ((TIP - BACK) * (y - KNEE)) / (TOP - KNEE);

export function fencePost(): Mesh {
  const mesh = new Mesh();
  const x = -1.97;
  mesh.tube([x, FOOT, BACK + 0.06], [x, KNEE, BACK + 0.06], 0.045, 6);
  mesh.tube([x, KNEE, BACK + 0.06], [x, TOP + 0.02, TIP + 0.06], 0.045, 6);
  mesh.box([x - 0.09, 0.98, BACK - 0.07], [x + 0.09, 1.03, BACK + 0.13], "y-");
  return mesh;
}

export function cables(): Mesh {
  const mesh = new Mesh();
  for (const y of [1.12, 1.42, 1.74, 2.06, 2.38, 2.68, 3.02, 3.36])
    mesh.tube([-2, y, lean(y) - 0.012], [2, y, lean(y) - 0.012], 0.008, 3, [0.008, 0.3]);
  return mesh;
}

/** Wires crossing at 45 degrees. */
export function netting(pitch = 0.17): Mesh {
  const mesh = new Mesh();
  const [low, high] = [1.05, TOP - 0.02];
  const tall = high - low;
  const wire = ([x, y]: [number, number], [u, v]: [number, number]): void =>
    mesh.tube([x, y, lean(y)], [u, v, lean(v)], 0.0035, 3, [0.0035, 0.22]);
  for (const slope of [1, -1])
    for (let start = -2 - tall; start < 2 + tall; start += pitch) {
      // x = start + slope * (y - low), inside the bay.
      const range = [(-2 - start) * slope, (2 - start) * slope].toSorted((a, b) => a - b);
      const from = low + Math.max(0, range[0]!);
      const to = low + Math.min(tall, range[1]!);
      if (to - from < 0.05) continue;
      const cross = (y: number): [number, number] => [start + slope * (y - low), y];
      if (from < KNEE && to > KNEE) {
        wire(cross(from), cross(KNEE));
        wire(cross(KNEE), cross(to));
      } else wire(cross(from), cross(to));
    }
  return mesh;
}

export const TYRE = { radius: 0.32, high: 0.25, hole: 0.18 } as const;
/** (radius, height) of a tyre lying flat, from inside at the bottom over the outside to inside at the top. */
const SECTION: [number, number][] = [
  [0.18, 0.045],
  [0.22, 0.004],
  [0.285, 0.006],
  [0.32, 0.045],
  [0.32, 0.09],
  [0.303, 0.103],
  [0.32, 0.118],
  [0.32, 0.135],
  [0.303, 0.148],
  [0.32, 0.162],
  [0.32, 0.205],
  [0.285, 0.244],
  [0.22, 0.25],
  [0.18, 0.205],
  [0.18, 0.045],
];
const PLAIN: [number, number][] = [
  [0.19, 0.03],
  [0.3, 0.01],
  [0.32, 0.06],
  [0.32, 0.19],
  [0.28, 0.25],
  [0.18, 0.21],
];

const round = ([r, h]: [number, number], angle: number, y: number): Point => [
  Math.sin(angle) * r,
  y + h,
  -Math.cos(angle) * r,
];

function ring(mesh: Mesh, section: readonly [number, number][], sides: number, y: number): void {
  for (let k = 1; k < section.length; k++) {
    const [a, b] = [section[k - 1]!, section[k]!];
    for (let i = 0; i < sides; i++) {
      const [j, k0] = [((i + 1) / sides) * Math.PI * 2, (i / sides) * Math.PI * 2];
      mesh.face(round(b, j, y), round(a, j, y), round(a, k0, y), round(b, k0, y));
    }
  }
}

/**
 * A stack of four tyres, its axis at the origin. Behind a belt only the top one is seen (`open`: false). `detail` 2
 * is for close by, 0 for far off.
 */
export function stack(detail: 0 | 1 | 2, open: boolean): Mesh {
  const mesh = new Mesh();
  const sides = [6, 9, 14][detail]!;
  if (open) {
    const side = detail === 2 ? SECTION.slice(2, 12) : PLAIN.slice(1, 4);
    for (let i = 0; i < 3; i++) ring(mesh, side, sides, i * TYRE.high);
    ring(mesh, detail === 2 ? SECTION : PLAIN, sides, 3 * TYRE.high);
  } else {
    // What the belt leaves to see: the upper half of the top tyre, and something dark under it.
    ring(mesh, detail === 2 ? SECTION.slice(5) : PLAIN.slice(2), sides, 3 * TYRE.high);
    if (detail === 2)
      ring(
        mesh,
        [
          [0.3, 0.6],
          [0.3, 0.86],
        ],
        sides,
        0,
      );
  }
  return mesh;
}

/** A bolt at the top and one at the bottom of the belt. */
export function beltBolts(): Mesh {
  const mesh = new Mesh();
  for (const y of [0.11, 0.8]) {
    mesh.box([-0.045, y - 0.045, -0.004], [0.045, y + 0.045, 0.006], "z+");
    mesh.tube([0, y, -0.008], [0, y, -0.002], 0.018, 6);
  }
  return mesh;
}

const BOARD = { wide: 0.96, low: 0.45, high: 1.66 } as const;
/** Strokes of the digits, in a box 1 wide and 2 high. */
const DIGITS: Record<string, [number, number][]> = {
  "0": [
    [0.3, 0],
    [0.7, 0],
    [1, 0.35],
    [1, 1.65],
    [0.7, 2],
    [0.3, 2],
    [0, 1.65],
    [0, 0.35],
    [0.3, 0],
  ],
  "1": [
    [0.15, 1.6],
    [0.65, 2],
    [0.65, 0],
  ],
  "5": [
    [0.95, 2],
    [0.1, 2],
    [0.05, 1.15],
    [0.65, 1.22],
    [1, 0.9],
    [1, 0.35],
    [0.68, 0],
    [0.3, 0],
    [0, 0.25],
  ],
};

/** Faces +z, towards who comes. Legs and back are `boardBack`. */
export function boardFront(): Mesh {
  const mesh = new Mesh();
  const x = BOARD.wide / 2;
  mesh.face(
    [-x, BOARD.low, 0.02],
    [x, BOARD.low, 0.02],
    [x, BOARD.high, 0.02],
    [-x, BOARD.high, 0.02],
  );
  return mesh;
}

export function boardBack(): Mesh {
  const mesh = new Mesh();
  const x = BOARD.wide / 2;
  mesh.box([-x - 0.02, BOARD.low - 0.02, -0.02], [x + 0.02, BOARD.high + 0.02, 0.016]);
  for (const at of [-0.3, 0.3]) mesh.box([at - 0.03, -0.2, -0.07], [at + 0.03, 1.3, -0.02], "y-");
  return mesh;
}

export function boardDigits(metres: number): Mesh {
  const mesh = new Mesh();
  const text = String(metres);
  const [wide, high, pen, gap] = [0.17, 0.32, 0.036, 0.11];
  const z = 0.024;
  const total = text.length * wide + (text.length - 1) * gap;
  const bottom = (BOARD.low + BOARD.high) / 2 - high;
  [...text].forEach((digit, place) => {
    const left = -total / 2 + place * (wide + gap);
    const points = DIGITS[digit]!.map(([x, y]) => [left + x * wide, bottom + y * high] as const);
    for (const [x, y] of points)
      mesh.face(
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return [x + Math.cos(a) * pen, y + Math.sin(a) * pen, z] as const;
        }),
      );
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [px, py] = [(-(b[1] - a[1]) / long) * pen, ((b[0] - a[0]) / long) * pen];
      mesh.face(
        [a[0] - px, a[1] - py, z],
        [b[0] - px, b[1] - py, z],
        [b[0] + px, b[1] + py, z],
        [a[0] + px, a[1] + py, z],
      );
    }
  });
  // A frame.
  const [x, low, top] = [BOARD.wide / 2 - 0.035, BOARD.low + 0.035, BOARD.high - 0.035];
  for (const [a, b, c, d] of [
    [-x, x, low, low + 0.03],
    [-x, x, top - 0.03, top],
    [-x, -x + 0.03, low + 0.03, top - 0.03],
    [x - 0.03, x, low + 0.03, top - 0.03],
  ] as const)
    mesh.face([a, c, z], [b, c, z], [b, d, z], [a, d, z]);
  return mesh;
}
