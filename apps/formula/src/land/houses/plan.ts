/**
 * Where every triangle of the villages and the power line goes. World metres: x east, z south, y up.
 * Wall UVs are in repeats of their texture, v downwards.
 */
import type { MeshData } from "@vektor/engine";

export const KINDS = ["house", "farm", "shed", "hall", "flats", "church", "hangar"] as const;
type Kind = (typeof KINDS)[number];

export const WALLS = ["wall0", "wall1", "wall2", "wall3", "wall4"] as const;
export type Stuff =
  | (typeof WALLS)[number]
  | "roofRed"
  | "roofGrey"
  | "roofMetal"
  | "roofFlat"
  | "boards"
  | "weathered"
  | "base"
  | "metal"
  | "door"
  | "glass"
  | "copper"
  | "solar";

export type Point = readonly [number, number, number];
type Uv = readonly [number, number];

export interface House {
  kind: Kind;
  x: number;
  z: number;
  /** Half the long and half the short side. */
  l: number;
  w: number;
  /** Radians of the long axis from +x towards +z. */
  angle: number;
  eaves: number;
}

export const readHouse = (row: readonly number[]): House => ({
  kind: KINDS[row[0]!]!,
  x: row[1]! / 10,
  z: row[2]! / 10,
  l: row[3]! / 10,
  w: row[4]! / 10,
  angle: (row[5]! * Math.PI) / 180,
  eaves: row[6]! / 10,
});

export interface Ground {
  /** Lowest and highest ground, the latter less a bit, under the corners. */
  foot: number;
  floor: number;
}

export function groundUnder(house: House, heightAt: (x: number, z: number) => number): Ground {
  const c = Math.cos(house.angle);
  const s = Math.sin(house.angle);
  const heights = [-1, 1].flatMap((i) =>
    [-1, 1].map((j) =>
      heightAt(
        house.x + i * house.l * c - j * house.w * s,
        house.z + i * house.l * s + j * house.w * c,
      ),
    ),
  );
  const foot = Math.min(...heights);
  return { foot, floor: Math.max(foot, Math.max(...heights) - 0.3) };
}

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Point, b: Point, k = 1): Point => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Point): Point => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

export class Mesher {
  /** Eight numbers a vertex, positions in world metres. */
  private readonly data: number[] = [];
  readonly indices: number[] = [];

  private vertex(p: Point, n: Point, uv: Uv): number {
    this.data.push(...p, ...n, ...uv);
    return this.data.length / 8 - 1;
  }

  /** A flat polygon, its corners in order either way round; `out` says which side is its front. */
  face(points: readonly Point[], uvs: readonly Uv[], out: Point): void {
    let n = unit(cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!)));
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    if (flip) n = [-n[0], -n[1], -n[2]];
    const at = points.map((p, i) => this.vertex(p, n, uvs[i]!));
    for (let i = 2; i < at.length; i++)
      this.indices.push(at[0]!, at[flip ? i : i - 1]!, at[flip ? i - 1 : i]!);
  }

  /** A three-sided member of a `Material.lines` mesh. */
  line(from: Point, to: Point, radius: number, spacing: number): void {
    const d = unit(sub(to, from));
    const u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(d, u);
    const rings = [0, 1, 2].map((k) => {
      const a = (k * 2 * Math.PI) / 3;
      const n = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], v, Math.sin(a));
      return [from, to].map((p) => this.vertex(add(p, n, radius), n, [radius, spacing]));
    });
    rings.forEach(([a, b], k) => {
      const [c, e] = rings[(k + 1) % 3]!;
      this.indices.push(a!, c!, e!, a!, e!, b!);
    });
  }

  /** The mesh with its positions measured from `origin`. */
  build(origin: Point): MeshData {
    const vertices = new Float32Array(this.data.length);
    for (let i = 0; i < this.data.length; i++)
      vertices[i] = this.data[i]! - (i % 8 < 3 ? origin[i % 8]! : 0);
    return { vertices, indices: new Uint32Array(this.indices) };
  }
}

const meshOf = (meshes: Map<Stuff, Mesher>, stuff: Stuff): Mesher => {
  let mesh = meshes.get(stuff);
  if (!mesh) meshes.set(stuff, (mesh = new Mesher()));
  return mesh;
};

/** 0..1, the same for the same house and question. */
const chance = (index: number, salt: number): number => {
  let h = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};

/** A blank pier of the facade texture: plaster without a window. */
const PIER: readonly Uv[] = [
  [0.01, 0],
  [0.04, 0],
  [0.025, -0.5],
  [0.01, -0.5],
];
/** Metres of one repeat of the board and tile textures. */
const REPEAT = 3;

/** From and to, along one axis of a house: along it (a), up (y) or across (b). */
type Range = readonly [number, number];
type Place = (a: number, y: number, b: number) => Point;

const planar = (points: readonly Point[]): Uv[] => {
  const n = cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!));
  const flat = Math.abs(n[1]) > Math.hypot(n[0], n[2]);
  const along = unit([n[2], 0, -n[0]]);
  return points.map((p) =>
    flat
      ? [p[0] / REPEAT, p[2] / REPEAT]
      : [(p[0] * along[0] + p[2] * along[2]) / REPEAT, -p[1] / REPEAT],
  );
};

export function buildHouse(
  house: House,
  index: number,
  ground: Ground,
  detailed: boolean,
  meshes: Map<Stuff, Mesher>,
  /** Degrees of its roof. */
  steep = 38,
): void {
  const { kind, l, w, eaves } = house;
  const { foot, floor } = ground;
  const c = Math.cos(house.angle);
  const s = Math.sin(house.angle);
  const at: Place = (a, y, b) => [house.x + a * c - b * s, y, house.z + a * s + b * c];
  /** A direction in the house's frame. */
  const to = (a: number, y: number, b: number): Point => [a * c - b * s, y, a * s + b * c];
  const face = (stuff: Stuff, points: readonly Point[], out: Point, uvs = planar(points)) =>
    meshOf(meshes, stuff).face(points, uvs, out);
  const box = (stuff: Stuff, a: Range, y: Range, b: Range, top = true) => {
    for (const [i, end] of [a[0], a[1]].entries())
      face(
        stuff,
        [at(end, y[0], b[0]), at(end, y[0], b[1]), at(end, y[1], b[1]), at(end, y[1], b[0])],
        to(i * 2 - 1, 0, 0),
      );
    for (const [i, side] of [b[0], b[1]].entries())
      face(
        stuff,
        [at(a[0], y[0], side), at(a[1], y[0], side), at(a[1], y[1], side), at(a[0], y[1], side)],
        to(0, 0, i * 2 - 1),
      );
    if (top)
      face(
        stuff,
        [at(a[0], y[1], b[0]), at(a[1], y[1], b[0]), at(a[1], y[1], b[1]), at(a[0], y[1], b[1])],
        [0, 1, 0],
      );
  };

  const barn = kind === "shed" || (kind === "farm" && w > 6);
  const tall = kind === "hall" || kind === "hangar";
  const plaster: Stuff =
    kind === "church" ? "wall0" : WALLS[Math.floor(chance(index, 1) * WALLS.length)]!;
  const timber: Stuff = chance(index, 2) < 0.5 ? "boards" : "weathered";
  const skin: Stuff = barn ? timber : tall ? "metal" : plaster;
  const sill = floor + 0.5;
  const top = floor + eaves;

  box("base", [-l, l], [foot - 2, sill], [-w, w], false);

  // Walls, in whole bays and storeys so that no window is cut.
  const storeys = Math.max(1, Math.round((top - sill) / 2.8));
  const corners: readonly (readonly [number, number])[] = [
    [-l, -w],
    [l, -w],
    [l, w],
    [-l, w],
  ];
  corners.forEach(([a, b], i) => {
    const [a2, b2] = corners[(i + 1) % 4]!;
    const points = [at(a, sill, b), at(a2, sill, b2), at(a2, top, b2), at(a, top, b)];
    const out = to(i === 1 ? 1 : i === 3 ? -1 : 0, 0, i === 0 ? -1 : i === 2 ? 1 : 0);
    if (skin !== plaster) face(skin, points, out);
    else if (kind === "church") face(skin, points, out, [...PIER]);
    else {
      const u = Math.max(1, Math.round((i % 2 ? 2 * w : 2 * l) / 3)) / 2;
      const v = -storeys / 2;
      face(skin, points, out, [
        [0, 0],
        [u, 0],
        [u, v],
        [0, v],
      ]);
    }
  });

  const flat = kind === "flats";
  const pitch = tall ? (8 * Math.PI) / 180 : ((steep + 4 * chance(index, 3)) * Math.PI) / 180;
  const rise = Math.tan(pitch);
  const over = tall ? 0.4 : 0.6 + 0.3 * chance(index, 4);
  const thick = 0.18;
  const roof: Stuff = tall
    ? "roofMetal"
    : chance(index, 5) < (kind === "church" ? 0.3 : 0.6)
      ? "roofRed"
      : "roofGrey";

  if (flat) {
    const a: Range = [-l - 0.4, l + 0.4];
    const b: Range = [-w - 0.4, w + 0.4];
    if (!detailed) {
      face(
        "roofFlat",
        [at(a[0], top, b[0]), at(a[1], top, b[0]), at(a[1], top, b[1]), at(a[0], top, b[1])],
        [0, 1, 0],
      );
    } else box("roofFlat", a, [top, top + 0.45], b);
    if (detailed) {
      face(
        "base",
        [at(a[0], top, b[0]), at(a[1], top, b[0]), at(a[1], top, b[1]), at(a[0], top, b[1])],
        [0, -1, 0],
      );
      for (let i = 0; i < 2; i++) {
        const x = (chance(index, 6 + i) - 0.5) * l;
        box("base", [x - 0.6, x + 0.6], [top + 0.45, top + 1.5], [-0.8, 0.8]);
      }
    }
  } else {
    const end = l + (detailed ? over * 0.7 : 0.15);
    const edge = w + over;
    const ridge = top + w * rise;
    const low = top - over * rise;
    const lift = detailed ? thick : 0.02;
    const slope = Math.hypot(edge, ridge - low) / REPEAT;
    for (const side of [-1, 1]) {
      const sheet = (dy: number) => [
        at(-end, low + dy, side * edge),
        at(end, low + dy, side * edge),
        at(end, ridge + dy, 0),
        at(-end, ridge + dy, 0),
      ];
      const uvs: Uv[] = [
        [0, slope],
        [(2 * end) / REPEAT, slope],
        [(2 * end) / REPEAT, 0],
        [0, 0],
      ];
      face(roof, sheet(lift), to(0, 1, side * rise), uvs);
      if (!detailed) continue;
      const under = sheet(0);
      face(tall ? "metal" : "boards", under, to(0, -1, -side * rise));
      const above = sheet(lift);
      // The roof's thickness: along the eaves and up both rakes.
      for (const [i, j, out] of [
        [0, 1, to(0, 0, side)],
        [1, 2, to(1, 0, 0)],
        [3, 0, to(-1, 0, 0)],
      ] as const)
        face(tall ? "metal" : "boards", [under[i]!, under[j]!, above[j]!, above[i]!], out);
    }
    for (const side of [-1, 1]) {
      const points = [at(side * l, top, -w), at(side * l, top, w), at(side * l, ridge, 0)];
      const clad = kind === "farm" || (kind === "house" && chance(index, 8) < 0.35);
      if (skin !== plaster) face(skin, points, to(side, 0, 0));
      else if (clad) face(timber, points, to(side, 0, 0));
      else face(plaster, points, to(side, 0, 0), PIER.slice(0, 3));
    }
  }

  if (kind === "church") buildTower(house, ground, at, to, face, box);
  if (tall || barn) {
    // A door strip on one long side, and the hangar's gate at its end.
    const half = tall ? l * 0.7 : Math.min(1.6, l * 0.5);
    const high = sill + Math.min(tall ? 4 : 2.8, eaves - 0.8);
    const b = w + 0.04;
    face(
      "door",
      [at(-half, sill, b), at(half, sill, b), at(half, high, b), at(-half, high, b)],
      to(0, 0, 1),
    );
    if (kind === "hangar" && detailed) {
      const a = l + 0.04;
      const g = w * 0.8;
      face(
        "door",
        [at(a, sill, -g), at(a, sill, g), at(a, top - 0.4, g), at(a, top - 0.4, -g)],
        to(1, 0, 0),
      );
    }
  }
  if (!detailed || flat || tall || kind === "shed") return;

  const ridge = top + w * rise;
  if (kind !== "church" && !barn) {
    for (let i = 0; i < (chance(index, 9) < 0.3 ? 2 : 1); i++) {
      const a = (i ? -1 : 1) * l * (0.25 + 0.35 * chance(index, 10));
      const b = w * 0.18;
      const high = ridge + 0.6;
      box("base", [a - 0.3, a + 0.3], [ridge - b * rise, high], [b - 0.3, b + 0.3]);
      box("door", [a - 0.4, a + 0.4], [high, high + 0.12], [b - 0.4, b + 0.4]);
    }
    if (storeys >= 2 && chance(index, 11) < 0.45) {
      const side = chance(index, 12) < 0.5 ? -1 : 1;
      const y = sill + (top - sill) / storeys;
      const a: Range = [-l * 0.85, l * 0.85];
      const b: Range = side > 0 ? [w, w + 1.1] : [-w - 1.1, -w];
      box(timber, a, [y - 0.15, y], b);
      face(
        timber,
        [
          at(a[0], y - 0.15, b[0]),
          at(a[1], y - 0.15, b[0]),
          at(a[1], y - 0.15, b[1]),
          at(a[0], y - 0.15, b[1]),
        ],
        [0, -1, 0],
      );
      const rail = side * (w + 1.05);
      box(timber, a, [y + 0.15, y + 1], [rail - 0.04, rail + 0.04]);
      for (const x of [a[0], 0, a[1]])
        box(timber, [x - 0.07, x + 0.07], [y, y + 1.1], [rail - 0.08, rail + 0.08]);
    }
  }
  // Solar fields on the slope that looks south (+z).
  if (Math.abs(c) > 0.5 && chance(index, 13) < 0.25 && kind !== "church") {
    const side = Math.sign(c);
    const on = (a: number, k: number) =>
      at(a, top + (1 - k) * w * rise + thick + 0.07, side * w * k);
    const a = l * (0.45 + 0.35 * chance(index, 14));
    const points = [on(-a, 0.85), on(a, 0.85), on(a, 0.15), on(-a, 0.15)];
    const uvs: Uv[] = [
      [0, 2],
      [a, 2],
      [a, 0],
      [0, 0],
    ];
    face("solar", points, to(0, 1, side * rise), uvs);
  }
}

function buildTower(
  house: House,
  { foot, floor }: Ground,
  at: Place,
  to: (a: number, y: number, b: number) => Point,
  face: (stuff: Stuff, points: readonly Point[], out: Point, uvs?: Uv[]) => void,
  box: (stuff: Stuff, a: Range, y: Range, b: Range, top?: boolean) => void,
): void {
  const { l, w, eaves } = house;
  const half = Math.min(3.5, Math.max(1.4, w * 0.45));
  const mid = l - half * 0.6;
  const high = floor + eaves * 2.4;
  box("base", [mid - half, mid + half], [foot - 2, floor + 0.5], [-half, half], false);
  const corners: readonly (readonly [number, number])[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const spire = at(mid, high + Math.max(5, eaves * 1.5), 0);
  corners.forEach(([a, b], i) => {
    const [a2, b2] = corners[(i + 1) % 4]!;
    const p = (u: number, v: number, y: number) => at(mid + u * half, y, v * half);
    const out = to((a + a2) / 2, 0, (b + b2) / 2);
    face(
      "wall0",
      [p(a, b, floor + 0.5), p(a2, b2, floor + 0.5), p(a2, b2, high), p(a, b, high)],
      out,
      [...PIER],
    );
    // The sound openings under the spire.
    const lift = (t: number, y: number) =>
      at(
        mid + (a + (a2 - a) * t) * half + ((a + a2) / 2) * 0.04,
        y,
        (b + (b2 - b) * t) * half + ((b + b2) / 2) * 0.04,
      );
    face(
      "glass",
      [
        lift(0.32, high - 2.6),
        lift(0.68, high - 2.6),
        lift(0.68, high - 0.8),
        lift(0.32, high - 0.8),
      ],
      out,
    );
    // Eight sides of the spire: each wall's two halves fold out from the middle of its edge.
    const middle = at(mid + ((a + a2) / 2) * half * 1.2, high, ((b + b2) / 2) * half * 1.2);
    face("copper", [p(a, b, high), middle, spire], add(out, [0, 0.4, 0]));
    face("copper", [middle, p(a2, b2, high), spire], add(out, [0, 0.4, 0]));
  });
  // Tall windows along the nave.
  const count = Math.max(0, Math.floor((2 * l - 2 * half) / 3.5));
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const a = -l + ((i + 0.5) * (2 * l - 2 * half)) / count;
      const b = side * (w + 0.04);
      const y = floor + eaves * 0.3;
      face(
        "glass",
        [
          at(a - 0.5, y, b),
          at(a + 0.5, y, b),
          at(a + 0.5, floor + eaves * 0.8, b),
          at(a, floor + eaves * 0.9, b),
          at(a - 0.5, floor + eaves * 0.8, b),
        ],
        to(0, 0, side),
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0.5, 1],
          [0, 1],
        ],
      );
    }
}

export type Pylon = readonly [number, number];

/** Spans of the line: from the westmost always to the nearest one left. Gaps over 500 m stay open. */
export function chainPylons(pylons: readonly (readonly number[])[]): [Pylon, Pylon][] {
  const left = pylons.map((p): Pylon => [p[0]!, p[1]!]).toSorted((a, b) => a[0] - b[0]);
  const spans: [Pylon, Pylon][] = [];
  let from = left.shift();
  while (from && left.length > 0) {
    const [x, z] = from;
    const far = (p: Pylon) => Math.hypot(p[0] - x, p[1] - z);
    const next: Pylon = left.reduce((best, p) => (far(p) < far(best) ? p : best));
    left.splice(left.indexOf(next), 1);
    if (far(next) <= 500) spans.push([from, next]);
    from = next;
  }
  return spans;
}

/** Height and half length of the cross arms. */
const ARMS = [
  [27, 8],
  [31.5, 6.5],
  [36, 5],
] as const;
const TIP = 39;

/** Half the width of a mast at height `h`. */
const width = (h: number) => (h < 24 ? 3.5 - (2.5 * h) / 24 : 1);

/** A lattice mast standing on `base`; its arms reach across the direction `ahead` of the line. */
export function buildMast(mesh: Mesher, base: Point, ahead: Pylon): void {
  const [x, y, z] = base;
  const [c, s] = ahead;
  const at = (a: number, h: number, b: number): Point => [
    x + a * c - b * s,
    y + h,
    z + a * s + b * c,
  ];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  const corner = (i: number, h: number) => {
    const [a, b] = corners[i % 4]!;
    return at(a * width(h), h, b * width(h));
  };
  const levels = [-1.5, 5, 10.5, 15.5, 20, 24, 27, 31.5, 36];
  for (let i = 0; i < 4; i++) {
    for (let k = 1; k < levels.length; k++) {
      const [low, high] = [levels[k - 1]!, levels[k]!];
      mesh.line(corner(i, low), corner(i, high), 0.12, 0);
      mesh.line(corner(i + (k % 2), low), corner(i + 1 - (k % 2), high), 0.05, 2);
      mesh.line(corner(i, high), corner(i + 1, high), 0.05, 4);
    }
    mesh.line(corner(i, 36), at(0, TIP, 0), 0.08, 0);
  }
  for (const [h, half] of ARMS)
    for (const side of [-1, 1]) {
      const end = at(0, h, side * half);
      for (const a of [-1, 1]) mesh.line(at(a, h, side), end, 0.08, 0);
      mesh.line(at(0, h + 2, side), end, 0.05, 3);
      mesh.line(end, at(0, h - 1.4, side * half), 0.09, 0);
    }
}

/** One cable from `from` to `to`, hanging by 2.5 % of its span. */
export function buildSpan(
  from: Point,
  to: Point,
  radius: number,
  spacing: number,
  mesh = new Mesher(),
): Mesher {
  const sag = 0.025 * Math.hypot(to[0] - from[0], to[2] - from[2]);
  const parts = 12;
  const point = (t: number): Point =>
    add(add(from, sub(to, from), t), [0, -4 * sag * t * (1 - t), 0]);
  for (let i = 0; i < parts; i++)
    mesh.line(point(i / parts), point((i + 1) / parts), radius, spacing);
  return mesh;
}

/** Where the six conductors and the earth wire hang on a mast. */
export function hooks(base: Point, [c, s]: Pylon): Point[] {
  const at = (h: number, b: number): Point => [base[0] - b * s, base[1] + h, base[2] + b * c];
  return [...ARMS.flatMap(([h, half]) => [at(h - 1.4, -half), at(h - 1.4, half)]), at(TIP, 0)];
}
