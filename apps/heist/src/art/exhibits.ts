/**
 * The museum's pieces. `at` is the centre of the footprint on the surface the piece stands on, yaw
 * turns it around +Y, and at yaw 0 its front faces +Z. Textures of the surface layers must be set.
 */
import type { Material, MaterialId, MeshData } from "@vektor/engine";
import { glyphs, Mesher, textWidth, type V3 } from "@vektor/shell";
import { IDENTITY, type Kit } from "./kit";
import { Layer, SIZES } from "./materials";
import { cone, ellipsoid, type Field, sculpt, smax, smin } from "./sculpt";

const TAU = Math.PI * 2;
type V2 = readonly [number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Repeatable numbers in 0..1. */
const hash = (a: number, b = 0): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---- Materials of the pieces ----

function createShades(kit: Kit) {
  const m = (material: Material): MaterialId => kit.engine.addMaterial(material);
  const textured = (
    layer: number,
    baseColor: V3,
    roughness = 1,
    metallic = 0,
    scale = 1,
  ): MaterialId => m({ baseColor, roughness, metallic, layer, tiling: scale / SIZES[layer]! });
  const glaze = (r: number, g: number, b: number): MaterialId =>
    m({ baseColor: [r, g, b], roughness: 0.16, clearcoat: 1 });
  return {
    terracotta: textured(Layer.stone, [0.46, 0.17, 0.06], 0.62, 0, 3),
    blackGlaze: glaze(0.012, 0.009, 0.007),
    porcelain: glaze(0.7, 0.72, 0.68),
    cobalt: glaze(0.012, 0.035, 0.2),
    celadon: glaze(0.22, 0.38, 0.27),
    oxblood: glaze(0.17, 0.008, 0.006),
    brass: textured(Layer.steel, [0.78, 0.55, 0.22], 0.8, 1, 2),
    gilt: textured(Layer.stone, [0.85, 0.6, 0.24], 0.5, 1, 4),
    lacquer: m({ baseColor: [0.012, 0.01, 0.009], roughness: 0.22, clearcoat: 0.6 }),
    engineGreen: textured(Layer.paint, [0.018, 0.085, 0.05], 0.8, 0, 2),
    engineRed: textured(Layer.paint, [0.2, 0.016, 0.01], 0.8, 0, 2),
    iron: textured(Layer.steel, [0.09, 0.085, 0.08], 1.2, 1, 2),
    fossil: textured(Layer.stone, [0.2, 0.115, 0.055], 0.55, 0, 3),
    matrix: textured(Layer.stone, [0.34, 0.31, 0.26], 1, 0, 2),
    whiteStone: textured(Layer.stone, [0.72, 0.69, 0.63], 0.6, 0, 4),
    silver: textured(Layer.bronze, [0.7, 0.68, 0.62], 0.6, 1, 8),
    goldCoin: textured(Layer.stone, [0.83, 0.56, 0.18], 0.42, 1, 8),
    copperCoin: textured(Layer.bronze, [0.55, 0.28, 0.14], 0.8, 1, 8),
    card: m({ baseColor: [0.62, 0.58, 0.48], roughness: 0.8 }),
    ink: m({ baseColor: [0.02, 0.016, 0.012], roughness: 0.6 }),
  };
}
type Shades = ReturnType<typeof createShades>;
const shadeCache = new WeakMap<Kit, Shades>();
function shades(kit: Kit): Shades {
  let s = shadeCache.get(kit);
  if (!s) shadeCache.set(kit, (s = createShades(kit)));
  return s;
}

// ---- Geometry helpers ----

/** Meshers by material in the piece's own space, moved into the kit at the end. */
class Piece {
  private readonly parts = new Map<MaterialId, Mesher>();

  of(material: MaterialId): Mesher {
    let mesher = this.parts.get(material);
    if (!mesher) this.parts.set(material, (mesher = new Mesher()));
    return mesher;
  }

  done(kit: Kit, room: number, at: V3, yaw: number): void {
    for (const [material, mesher] of this.parts)
      kit.mesh(material, room).append(mesher, { at, yaw });
  }
}

/** A mesh of its own, for special UVs or normals. Vertices are in world space. */
export function addRaw(
  kit: Kit,
  room: number,
  material: MaterialId,
  data: MeshData,
  castsShadow = true,
): void {
  const transforms = kit.engine.createTransforms(1);
  transforms.write(IDENTITY);
  kit.engine.addBatch({
    mesh: kit.engine.addMesh(data),
    material,
    transforms,
    instances: new Uint32Array([0]),
    castsShadow,
    ...(room < 0 ? {} : { room }),
  });
}

function placed(data: MeshData, at: V3, yaw: number, scale = 1): MeshData {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const vertices = data.vertices.slice();
  for (let o = 0; o < vertices.length; o += 8) {
    for (const [k, size, move] of [
      [0, scale, at],
      [3, 1, [0, 0, 0] as V3],
    ] as const) {
      const x = vertices[o + k]! * size;
      const z = vertices[o + k + 2]! * size;
      vertices[o + k] = c * x + s * z + move[0];
      vertices[o + k + 1] = vertices[o + k + 1]! * size + move[1];
      vertices[o + k + 2] = c * z - s * x + move[2];
    }
  }
  return { vertices, indices: data.indices };
}

/** Catmull-Rom through the points, `n` steps per span. */
function spline(points: readonly V3[], n: number): V3[] {
  const out: V3[] = [];
  const p = (i: number): V3 => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i + 1 < points.length; i++) {
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = [0, 1, 2].map((a) => {
        const [p0, p1, p2, p3] = [p(i - 1)[a]!, p(i)[a]!, p(i + 1)[a]!, p(i + 2)[a]!];
        return (
          0.5 *
          (2 * p1 +
            (p2 - p0) * t +
            (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
            (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
        );
      });
      out.push(at as unknown as V3);
    }
  }
  out.push(p(points.length - 1));
  return out;
}

const curve = (points: readonly V2[], n: number): V2[] =>
  spline(
    points.map(([a, b]) => [a, b, 0]),
    n,
  ).map(([a, b]) => [Math.max(0, a), Math.max(0, b)]);

/** Turns a (along, radius) profile around the unit axis through `c`. */
function revolve(m: Mesher, profile: readonly V2[], segments: number, c: V3, axis: V3): void {
  const u = unit(cross(Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], axis));
  const v = cross(axis, u);
  m.grid(
    profile.map(([along, r]) =>
      range(segments).map((k) => {
        const a = (k / segments) * TAU;
        return add(c, add(mul(axis, along), add(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r))));
      }),
    ),
    true,
  );
}

const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];

/** A cylinder with chamfered ends from a to b. */
function rod(m: Mesher, a: V3, b: V3, r: number, segments = 10): void {
  const d = sub(b, a);
  const l = Math.hypot(...d);
  const e = Math.min(r * 0.25, l * 0.2);
  revolve(
    m,
    [
      [0, 0],
      [0, r - e],
      [e, r],
      [l - e, r],
      [l, r - e],
      [l, 0],
    ],
    segments,
    a,
    unit(d),
  );
}

/** Tube along a path with a radius per point, ends capped; `flat` squashes it along the second axis. */
function sweep(
  m: Mesher,
  path: readonly V3[],
  radius: (i: number) => number,
  segments: number,
  flat = 1,
  start: V3 = [0.31, 0.95, 0.11],
): void {
  let side = start;
  const last = path.length - 1;
  const rows = path.map((p, i) => {
    const t = unit(sub(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
    side = unit(sub(side, mul(t, dot(side, t))));
    const up = cross(t, side);
    const r = radius(i);
    return range(segments).map((k) => {
      const a = (k / segments) * TAU;
      return add(p, add(mul(side, Math.cos(a) * r), mul(up, Math.sin(a) * r * flat)));
    });
  });
  m.grid(rows, true);
  m.face(rows[0]!, sub(path[0]!, path[1]!));
  m.face(rows[last]!, sub(path[last]!, path[last - 1]!));
}

function torus(m: Mesher, c: V3, axis: V3, radius: number, tube: number, n = 32, k = 8): void {
  revolve(
    m,
    range(k + 1).map((i): V2 => {
      const a = -(i / k) * TAU;
      return [Math.sin(a) * tube, radius + Math.cos(a) * tube];
    }),
    n,
    c,
    axis,
  );
}

function ball(m: Mesher, c: V3, r: number, segments = 12): void {
  const rings = Math.max(4, segments >> 1);
  revolve(
    m,
    range(rings + 1).map((i): V2 => {
      const a = (i / rings - 0.5) * Math.PI;
      return [Math.sin(a) * r, i === 0 || i === rings ? 0 : Math.cos(a) * r];
    }),
    segments,
    c,
    Y,
  );
}

/** An octahedron, enough for a bead. */
function bead(m: Mesher, c: V3, r: number): void {
  for (const x of [-r, r])
    for (const y of [-r, r])
      for (const z of [-r, r])
        m.face([add(c, [x, 0, 0]), add(c, [0, y, 0]), add(c, [0, 0, z])], [x, y, z]);
}

/** Lettering centred on `at`, facing +Z. */
function lettering(m: Mesher, text: string, size: number, at: V3): void {
  const x = at[0] - textWidth(text, size) / 2;
  for (const poly of glyphs(text, size))
    m.face(
      poly.map(([px, py]): V3 => [x + px, at[1] - size / 2 + py, at[2]]),
      Z,
    );
}

/** A thin plate facing +Z with engraved lines; `at` is the centre of its back. */
function plate(piece: Piece, s: Shades, at: V3, lines: readonly string[], width: number): void {
  const step = width * 0.13;
  const height = step * (lines.length + 1);
  piece.of(s.brass).box(add(at, [0, 0, 0.004]), [width / 2, height / 2, 0.004], 0.0015);
  lines.forEach((line, i) => {
    const size = Math.min(step * (i === 0 ? 0.7 : 0.52), (width * 0.86) / textWidth(line, 1));
    const y = at[1] + ((lines.length - 1) / 2 - i) * step;
    lettering(piece.of(s.ink), line, size, [at[0], y, at[2] + 0.0084]);
  });
  for (const x of [-1, 1])
    rod(
      piece.of(s.iron),
      [at[0] + x * width * 0.455, at[1], at[2] + 0.008],
      [at[0] + x * width * 0.455, at[1], at[2] + 0.0095],
      width * 0.015,
      8,
    );
}

// ---- Vases ----

/** Radius of a profile at a height, on its outer (rising) part. */
function radiusAt(profile: readonly V2[], y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [y0, r0] = profile[i - 1]!;
    const [y1, r1] = profile[i]!;
    if (y1 > y0 && y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

/**
 * Brushwork on a turned body: `u` is the distance around it (at its widest) and y the height.
 */
class Painter {
  private readonly widest: number;
  constructor(
    private readonly m: Mesher,
    private readonly profile: readonly V2[],
    private readonly h: number,
  ) {
    this.widest = Math.max(...profile.map((p) => p[1]));
  }

  private put(angle: number, y: number): V3 {
    const r = (radiusAt(this.profile, y) + 0.0016) * this.h;
    return [Math.sin(angle) * r, y * this.h, Math.cos(angle) * r];
  }

  private quad(a: V2, b: V2, c: V2, d: V2): void {
    const pts = [a, b, c, d].map(([angle, y]) => this.put(angle, y));
    const mid = (a[0] + c[0]) / 2;
    this.m.face(pts, [Math.sin(mid), 0, Math.cos(mid)]);
  }

  /** A stroke through (angle, y) points; widths are fractions of the height. */
  stroke(points: readonly V2[], w0: number, w1: number = w0): void {
    const fine: V2[] = [];
    const k = this.widest;
    for (let i = 1; i < points.length; i++) {
      const [a0, y0] = points[i - 1]!;
      const [a1, y1] = points[i]!;
      const n = Math.max(1, Math.ceil(Math.hypot((a1 - a0) * k, y1 - y0) / 0.055));
      for (let j = i === 1 ? 0 : 1; j <= n; j++)
        fine.push([a0 + ((a1 - a0) * j) / n, y0 + ((y1 - y0) * j) / n]);
    }
    const sides = fine.map((p, i): [V2, V2] => {
      const before = fine[Math.max(0, i - 1)]!;
      const after = fine[Math.min(fine.length - 1, i + 1)]!;
      const du = (after[0] - before[0]) * k;
      const dy = after[1] - before[1];
      const l = Math.hypot(du, dy) || 1;
      const w = (w0 + ((w1 - w0) * i) / Math.max(1, fine.length - 1)) / 2;
      const [na, ny] = [((-dy / l) * w) / k, (du / l) * w];
      return [
        [p[0] + na, p[1] + ny],
        [p[0] - na, p[1] - ny],
      ];
    });
    for (let i = 1; i < sides.length; i++) {
      const [a, b] = sides[i - 1]!;
      const [d, c] = sides[i]!;
      this.quad(a, b, c, d);
    }
  }

  /** A band all round. */
  ring(y: number, width: number): void {
    const n = 36;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      this.quad([a, y - width / 2], [b, y - width / 2], [b, y + width / 2], [a, y + width / 2]);
    }
  }

  /** A leaf or petal from its foot towards a tip. */
  petal(from: V2, to: V2, width: number): void {
    const k = this.widest;
    const du = (to[0] - from[0]) * k;
    const dy = to[1] - from[1];
    const l = Math.hypot(du, dy) || 1;
    const [na, ny] = [((-dy / l) * width) / 2 / k, ((du / l) * width) / 2];
    const at = (t: number, side: number): V2 => {
      const w = Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.08)) * (t > 0.97 ? 0.1 : 1);
      return [from[0] + (to[0] - from[0]) * t + na * w * side, from[1] + dy * t + ny * w * side];
    };
    for (let i = 0; i < 4; i++)
      this.quad(at(i / 4, -1), at((i + 1) / 4, -1), at((i + 1) / 4, 1), at(i / 4, 1));
  }
}

/** Splits a turned body into materials by height and direction. */
function turned(
  piece: Piece,
  profile: readonly V2[],
  h: number,
  segments: number,
  material: (y: number, rising: boolean) => MaterialId,
): void {
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1]!;
    const b = profile[i]!;
    piece.of(material((a[0] + b[0]) / 2, b[0] >= a[0])).lathe(
      [
        [a[0] * h, a[1] * h],
        [b[0] * h, b[1] * h],
      ],
      segments,
      [0, 0, 0],
      "y",
    );
  }
}

function amphora(piece: Piece, s: Shades, h: number): void {
  const profile = curve(
    [
      [0, 0],
      [0.002, 0.15],
      [0.03, 0.165],
      [0.055, 0.115],
      [0.09, 0.11],
      [0.2, 0.215],
      [0.36, 0.3],
      [0.52, 0.318],
      [0.64, 0.275],
      [0.71, 0.18],
      [0.76, 0.11],
      [0.85, 0.095],
      [0.93, 0.115],
      [0.96, 0.165],
      [0.995, 0.17],
      [1.0, 0.145],
      [0.97, 0.11],
      [0.9, 0.075],
      [0.78, 0.065],
      [0.76, 0],
    ],
    2,
  );
  turned(piece, profile, h, 36, (y, rising) =>
    !rising || y < 0.085 || y > 0.705 ? s.blackGlaze : s.terracotta,
  );
  for (const side of [-1, 1]) {
    const path = spline(
      [
        [side * 0.095 * h, 0.9 * h, 0],
        [side * 0.21 * h, 0.91 * h, 0],
        [side * 0.265 * h, 0.82 * h, 0],
        [side * 0.265 * h, 0.71 * h, 0],
        [side * 0.245 * h, 0.625 * h, 0],
      ],
      6,
    );
    sweep(piece.of(s.blackGlaze), path, () => 0.024 * h, 10, 1, Z);
  }
  const p = new Painter(piece.of(s.blackGlaze), profile, h);
  for (const y of [0.245, 0.285, 0.625, 0.655]) p.ring(y, 0.008);
  // Rays above the foot.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    p.petal([a, 0.09], [a, 0.235], 0.055);
  }
  // Meander.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const q = (x: number, y: number): V2 => [((i + x) / n) * TAU, 0.296 + y * 0.042];
    p.stroke([q(0, 0), q(0, 1), q(0.75, 1), q(0.75, 0.3), q(0.4, 0.3), q(0.4, 0.62)], 0.0065);
    p.stroke([q(0, 0), q(1, 0)], 0.0065);
  }
  // Two panels of runners with spears and shields.
  for (const centre of [0, Math.PI]) {
    for (let k = -1; k <= 1; k++) {
      const a = centre + k * 0.62;
      const u = (x: number, y: number): V2 => [a + x * 1.5, y];
      const lean = k === 0 ? 0.035 : 0.015;
      p.stroke([u(lean, 0.55), u(lean * 1.3, 0.575)], 0.038, 0.03);
      p.stroke([u(lean * 1.3, 0.585), u(lean * 1.3 + 0.03, 0.605)], 0.014, 0.004);
      p.stroke([u(lean * 0.8, 0.54), u(0, 0.47)], 0.058, 0.028);
      p.stroke([u(0, 0.475), u(0.055, 0.432), u(0.045, 0.385)], 0.03, 0.012);
      p.stroke([u(0.045, 0.385), u(0.075, 0.382)], 0.01);
      p.stroke([u(-0.005, 0.475), u(-0.03, 0.42), u(-0.08, 0.392)], 0.03, 0.01);
      p.stroke([u(lean * 0.8, 0.525), u(0.065, 0.505), u(0.085, 0.545)], 0.016, 0.01);
      p.stroke([u(-0.06, 0.462), u(0.14, 0.592)], 0.006);
      if (k !== 1) {
        const ring = range(13).map((i): V2 => {
          const t = (i / 12) * TAU;
          return u(-0.03 + 0.027 * Math.cos(t), 0.513 + 0.04 * Math.sin(t));
        });
        p.stroke(ring, 0.014);
        p.stroke([u(-0.042, 0.513), u(-0.018, 0.513)], 0.022);
      }
    }
    for (const side of [-1, 1]) {
      const a = centre + side * 1.08;
      p.stroke(
        [
          [a, 0.37],
          [a, 0.615],
        ],
        0.01,
      );
      for (let i = 0; i < 6; i++)
        p.petal(
          [a, 0.39 + i * 0.038],
          [a + side * (i % 2 ? 0.17 : -0.12), 0.42 + i * 0.038],
          0.022,
        );
    }
  }
}

/** A blossom of rounded petals. */
function blossom(p: Painter, a: number, y: number, r: number, k: number): void {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU + k;
    p.petal(
      [a + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.25],
      [a + Math.cos(t) * r * 3, y + Math.sin(t) * r],
      r * 0.62,
    );
  }
  p.stroke(
    range(9).map((i): V2 => {
      const t = (i / 8) * TAU;
      return [a + Math.cos(t) * r * 0.55, y + Math.sin(t) * r * 0.18];
    }),
    r * 0.16,
  );
}

/** The stem scrolling round the jar. */
const vine = (a: number): number => 0.38 + 0.085 * Math.sin(a * 4);

function jar(piece: Piece, s: Shades, h: number): void {
  const profile = curve(
    [
      [0, 0],
      [0.002, 0.19],
      [0.025, 0.2],
      [0.09, 0.22],
      [0.25, 0.29],
      [0.45, 0.325],
      [0.6, 0.305],
      [0.69, 0.24],
      [0.735, 0.17],
      [0.775, 0.16],
      [0.79, 0],
    ],
    3,
  );
  turned(piece, profile, h, 32, () => s.porcelain);
  const lid = curve(
    [
      [0.755, 0.0],
      [0.756, 0.185],
      [0.775, 0.195],
      [0.84, 0.185],
      [0.89, 0.14],
      [0.915, 0.05],
      [0.93, 0.035],
      [0.95, 0.055],
      [0.975, 0.055],
      [0.995, 0.03],
      [1.0, 0],
    ],
    2,
  );
  turned(piece, lid, h, 32, () => s.porcelain);
  const p = new Painter(piece.of(s.cobalt), profile, h);
  for (const [y, w] of [
    [0.03, 0.012],
    [0.052, 0.006],
    [0.185, 0.007],
    [0.57, 0.007],
    [0.59, 0.004],
    [0.73, 0.01],
    [0.755, 0.006],
  ] as const)
    p.ring(y, w);
  const top = new Painter(piece.of(s.cobalt), lid, h);
  top.ring(0.778, 0.012);
  top.ring(0.845, 0.006);
  top.ring(0.962, 0.02);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    top.petal([a, 0.885], [a, 0.802], 0.05);
    for (const [from, to] of [
      [0.06, 0.175],
      [0.69, 0.6],
    ] as const) {
      p.petal([a, from], [a, to], 0.05);
      const outline: V2[] = [
        [a - 0.19, from],
        [a - 0.17, from + (to - from) * 0.7],
        [a, to + (to - from) * 0.12],
        [a + 0.17, from + (to - from) * 0.7],
        [a + 0.19, from],
      ];
      p.stroke(outline, 0.006);
    }
  }
  // A scrolling vine with blossoms and leaves.
  p.stroke(
    range(97).map((i): V2 => [(i / 96) * TAU, vine((i / 96) * TAU)]),
    0.012,
  );
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.375) / 4) * TAU;
    blossom(p, a, 0.44, 0.078, i);
    blossom(p, a + TAU / 8, 0.31, 0.062, i + 0.4);
  }
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * TAU;
    const up = i % 2 ? 1 : -1;
    p.petal([a, vine(a)], [a + 0.13, vine(a) + up * 0.065], 0.032);
    const curl = range(10).map((j): V2 => {
      const t = (j / 9) * 4.5;
      const r = 0.045 * (1 - j / 12);
      return [a - 0.1 + Math.cos(t) * r * 2, vine(a) - up * (0.05 + Math.sin(t) * r)];
    });
    if (i % 3 === 0) p.stroke(curl, 0.008, 0.004);
  }
}

function bowl(piece: Piece, s: Shades, h: number): void {
  const profile = curve(
    [
      [0, 0],
      [0.002, 0.36],
      [0.09, 0.37],
      [0.13, 0.46],
      [0.34, 0.69],
      [0.63, 0.83],
      [0.97, 0.9],
      [1.0, 0.88],
      [0.97, 0.855],
      [0.64, 0.775],
      [0.37, 0.62],
      [0.2, 0.36],
      [0.17, 0],
    ],
    3,
  );
  turned(piece, profile, h, 44, () => s.celadon);
  torus(piece.of(s.gilt), [0, 0.988 * h, 0], Y, 0.882 * h, 0.016 * h, 44, 6);
  // Repairs in gold lacquer.
  const p = new Painter(piece.of(s.gilt), profile, h);
  const cracks: V2[][] = [
    [
      [-0.5, 0.99],
      [-0.42, 0.78],
      [-0.55, 0.63],
      [-0.3, 0.45],
      [-0.33, 0.26],
      [-0.1, 0.13],
    ],
    [
      [-0.55, 0.63],
      [-0.82, 0.55],
      [-0.95, 0.38],
      [-1.3, 0.34],
    ],
    [
      [0.95, 0.99],
      [1.05, 0.72],
      [0.88, 0.6],
      [0.93, 0.42],
    ],
    [
      [2.7, 0.99],
      [2.55, 0.7],
      [2.75, 0.45],
      [2.5, 0.2],
    ],
  ];
  for (const crack of cracks) {
    const jagged = crack.flatMap((c, i): V2[] => {
      const next = crack[i + 1];
      if (!next) return [c];
      const mid: V2 = [(c[0] + next[0]) / 2 + (hash(i, c[0]) - 0.5) * 0.1, (c[1] + next[1]) / 2];
      return [c, mid];
    });
    p.stroke(jagged, 0.017, 0.009);
  }
}

function bottle(piece: Piece, s: Shades, h: number): void {
  const profile = curve(
    [
      [0, 0],
      [0.002, 0.11],
      [0.025, 0.12],
      [0.07, 0.15],
      [0.18, 0.212],
      [0.3, 0.215],
      [0.42, 0.165],
      [0.53, 0.085],
      [0.64, 0.052],
      [0.86, 0.047],
      [0.95, 0.058],
      [0.99, 0.078],
      [1.0, 0.07],
      [0.99, 0.052],
      [0.93, 0.035],
      [0.9, 0],
    ],
    4,
  );
  turned(piece, profile, h, 40, (y, rising) =>
    y > 0.955 || (y < 0.045 && rising) ? s.porcelain : s.oxblood,
  );
  torus(piece.of(s.gilt), [0, 0.997 * h, 0], Y, 0.07 * h, 0.006 * h, 40, 6);
}

/**
 * `variant` 0: black-figure amphora (0.6 h wide), 1: blue and white lidded jar (0.66 h),
 * 2: celadon bowl mended with gold (1.8 h), 3: oxblood bottle (0.45 h).
 */
export function vase(
  kit: Kit,
  room: number,
  at: V3,
  height: number,
  yaw: number,
  variant: number,
): void {
  const piece = new Piece();
  const make = [amphora, jar, bowl, bottle][((variant % 4) + 4) % 4]!;
  make(piece, shades(kit), height);
  piece.done(kit, room, at, yaw);
}

// ---- Sculptures ----

const meshes = new Map<string, MeshData>();
function cached(key: string, make: () => MeshData): MeshData {
  let mesh = meshes.get(key);
  if (!mesh) meshes.set(key, (mesh = make()));
  return mesh;
}

/** The jitter of a lattice point, made once: the sculptor asks for it millions of times. */
const jitters = new Map<number, V3>();
function jitter(n: number): V3 {
  let j = jitters.get(n);
  if (!j) jitters.set(n, (j = [hash(n, 1), hash(n, 2), hash(n, 3)]));
  return j;
}

/** Distance to the nearest of one jittered point per cell of a 3D grid, in cells. */
function lumps(x: number, y: number, z: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let best = 9;
  for (let k = -1; k <= 1; k++)
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const [a, b, c] = [ix + i, iy + j, iz + k];
        const n = a * 57 + b * 113 + c * 271;
        const [u, v, w] = jitter(n);
        const d = (x - a - u) ** 2 + (y - b - v) ** 2 + (z - c - w) ** 2;
        if (d < best) best = d;
      }
  return Math.sqrt(best);
}

/** A head facing +Z, about 0.25 m from chin to crown, centred between the ears. */
function head(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y - 0.02, z + 0.006, 0.076, 0.096, 0.096);
  d = smin(d, ellipsoid(x, y + 0.022, z - 0.022, 0.062, 0.088, 0.068), 0.03);
  d = smin(d, ellipsoid(x, y + 0.09, z - 0.066, 0.022, 0.017, 0.019), 0.028);
  d = smin(d, cone(ax, y, z, [0.054, -0.048, 0.004], [0.012, -0.092, 0.064], 0.014, 0.012), 0.028);
  d = smin(d, Math.hypot(ax - 0.042, y + 0.016, z - 0.05) - 0.024, 0.03);
  // Brow, then the sockets under it.
  d = smin(d, cone(ax, y, z, [0.008, 0.017, 0.086], [0.05, 0.016, 0.07], 0.012, 0.008), 0.013);
  d = smax(d, -ellipsoid(ax - 0.031, y + 0.004, z - 0.099, 0.023, 0.016, 0.026), 0.012);
  d = smin(d, Math.hypot(ax - 0.031, y + 0.004, z - 0.0695) - 0.0138, 0.002);
  const lid = (a: V3, b: V3, r: number): number => cone(ax, y, z, a, b, r);
  d = smin(d, lid([0.017, -0.003, 0.081], [0.03, 0.0048, 0.0865], 0.0042), 0.003);
  d = smin(d, lid([0.03, 0.0045, 0.0855], [0.047, -0.003, 0.077], 0.0042), 0.003);
  d = smin(d, lid([0.018, -0.008, 0.08], [0.031, -0.0135, 0.0825], 0.0033), 0.003);
  d = smin(d, lid([0.031, -0.0125, 0.0815], [0.044, -0.007, 0.076], 0.0033), 0.003);
  // Nose.
  d = smin(d, cone(x, y, z, [0, 0.012, 0.086], [0, -0.036, 0.113], 0.007, 0.0105), 0.009);
  d = smin(d, Math.hypot(ax - 0.0115, y + 0.041, z - 0.097) - 0.0085, 0.005);
  d = smax(d, -(Math.hypot(ax - 0.0065, y + 0.05, z - 0.099) - 0.0032), 0.003);
  // Mouth and chin.
  d = smin(d, cone(ax, y, z, [0, -0.06, 0.092], [0.023, -0.066, 0.081], 0.0072, 0.003), 0.004);
  d = smin(d, cone(ax, y, z, [0, -0.075, 0.09], [0.018, -0.07, 0.081], 0.0074, 0.003), 0.004);
  d = smax(d, -cone(ax, y, z, [0, -0.067, 0.101], [0.026, -0.068, 0.086], 0.0034), 0.002);
  d = smin(d, Math.hypot(x, y + 0.092, z - 0.07) - 0.0155, 0.018);
  // Ears.
  let ear = ellipsoid(ax - 0.077, y + 0.012, z + 0.006, 0.0095, 0.029, 0.018);
  ear = smax(ear, -ellipsoid(ax - 0.088, y + 0.01, z + 0.001, 0.008, 0.018, 0.009), 0.004);
  d = smin(d, ear, 0.005);
  // Short curls: the skull itself swells, from nothing at the hairline, so that no edge overhangs.
  if (d < 0.03) {
    const face = Math.min(z - 0.028 + (y - 0.06) * 0.35, 0.068 - y - ax * ax * 1.5);
    const nape = -0.055 - y + (z + 0.02) * 0.9;
    const beside = Math.min(0.022 - y, z + 0.03);
    const depth = Math.min(1, Math.max(0, -Math.max(face, nape, beside) / 0.014));
    if (depth > 0) {
      const lump = lumps(x / 0.031, y / 0.029, z / 0.031);
      const lock = Math.sin(lump * 9 + (x + y) * 120) * Math.sin(z * 140 + y * 60);
      d -= depth * (0.007 + 0.016 * Math.max(0, 1 - lump * 0.95) + 0.0028 * lock);
    }
  }
  return d;
}

// The head turns to its left and bows a little.
const HEAD_AT: V3 = [0, 0.475, 0.008];

/** Head and neck; y = 0 is the top of the socle. */
const headField: Field = (x, y, z) => {
  const [c, s] = [Math.cos(0.34), Math.sin(0.34)];
  const hy = y - HEAD_AT[1];
  const hz = z - HEAD_AT[2];
  const tx = c * x - s * hz;
  const tz = s * x + c * hz;
  const [cp, sp] = [Math.cos(0.09), Math.sin(0.09)];
  const k = 1.12;
  let d = head(tx / k, (cp * hy - sp * tz) / k, (sp * hy + cp * tz) / k) * k;
  d = smin(d, cone(x, y, z, [0, 0.26, -0.018], [0, 0.41, -0.002], 0.054, 0.043), 0.02);
  // Neck muscles.
  const ax = Math.abs(x);
  d = smin(d, cone(ax, y, z, [0.012, 0.285, 0.035], [0.047, 0.43, -0.006], 0.009, 0.013), 0.018);
  return Math.max(d, 0.265 - y);
};

/** The face is what one looks at. */
const faceDetail: Field = (x, y, z) => {
  // Front of the turned head.
  const ahead = z * Math.cos(0.34) + x * Math.sin(0.34);
  return ahead > 0.06 && y > 0.36 && y < 0.53 ? 9 : 1;
};

/** Draped shoulders and chest. */
const chestField: Field = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y - 0.17, z + 0.012, 0.142, 0.138, 0.09);
  d = smin(d, cone(ax, y, z, [0.03, 0.29, -0.028], [0.165, 0.2, -0.02], 0.033, 0.05), 0.07);
  d = smin(d, ellipsoid(ax - 0.15, y - 0.17, z + 0.012, 0.062, 0.085, 0.062), 0.05);
  d = smin(d, ellipsoid(ax - 0.055, y - 0.19, z - 0.035, 0.07, 0.05, 0.05), 0.04);
  d = smin(d, cone(x, y, z, [0, 0.24, -0.018], [0, 0.335, -0.012], 0.058, 0.05), 0.035);
  // A cloak over the left shoulder: a raised hem and folds that fan down from the shoulder.
  const slant = y - 0.25 + x * 0.75 + 0.012 * Math.sin(x * 30);
  const inCloak = Math.max(0, Math.min(1, -slant / 0.006));
  const fan = Math.atan2(y - 0.3, 0.17 - x);
  const fold = Math.sin(fan * 17 + 1.3 * Math.sin(x * 21 + y * 13));
  d -= inCloak * (0.008 + 0.006 * (1 - Math.abs(fold)) ** 2);
  d -= 0.005 * Math.exp(-(((slant + 0.012) / 0.008) ** 2));
  // The neckline of the tunic.
  const neckline = y - 0.288 + 0.9 * Math.max(0, 0.075 - ax) * Math.max(0, z) * 12;
  d -= 0.004 * Math.exp(-((neckline / 0.008) ** 2)) * (1 - inCloak);
  // The truncation: rounded below, narrowing into the socle.
  const cut = 0.012 + x * x * 2.6 + z * z * 2 - y;
  return smax(d, cut, 0.012);
};

/** A portrait bust on a turned socle. `variant` 0: pale stone, 1: bronze. */
export function bust(
  kit: Kit,
  room: number,
  at: V3,
  height: number,
  yaw: number,
  variant = 0,
): void {
  const s = shades(kit);
  const scale = height / 0.72;
  const parts = [
    cached("head", () =>
      sculpt(headField, [-0.14, 0.24, -0.14], [0.14, 0.63, 0.15], 0.0032, 4600, faceDetail),
    ),
    cached("chest", () =>
      sculpt(chestField, [-0.25, -0.02, -0.15], [0.25, 0.37, 0.15], 0.004, 1600),
    ),
  ];
  const material = variant % 2 ? kit.materials.bronze : s.whiteStone;
  for (const data of parts)
    addRaw(kit, room, material, placed(data, [at[0], at[1] + 0.105 * scale, at[2]], yaw, scale));
  const piece = new Piece();
  const socle = curve(
    [
      [0, 0],
      [0.001, 0.098],
      [0.022, 0.098],
      [0.03, 0.084],
      [0.052, 0.062],
      [0.085, 0.056],
      [0.1, 0.078],
      [0.118, 0.08],
      [0.124, 0.05],
      [0.126, 0],
    ],
    2,
  );
  piece.of(variant % 2 ? kit.materials.marble : kit.materials.darkMarble).lathe(
    socle.map(([y, r]): V2 => [y * scale, r * scale]),
    24,
    [0, 0, 0],
    "y",
  );
  piece.done(kit, room, at, yaw);
}

/** An abstract standing figure: twisted, pierced, with an egg of a head. y = 0 is its base. */
const torsoField: Field = (x, y, z) => {
  const turn = 0.85 * (y - 0.9);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const u = c * x - s * z;
  const w = s * x + c * z;
  let d = cone(u * 0.95, y, w * 1.35, [0.02, -0.05, 0], [-0.03, 0.72, 0], 0.17, 0.13);
  d = smin(d, ellipsoid(u + 0.03, y - 0.9, w, 0.23, 0.29, 0.16), 0.16);
  d = smin(d, cone(u, y, w, [-0.02, 1.0, 0], [0.04, 1.34, 0.01], 0.105, 0.09), 0.13);
  d = smin(d, ellipsoid(u - 0.05, y - 1.52, w, 0.25, 0.3, 0.14), 0.13);
  d = smin(d, ellipsoid(u + 0.17, y - 1.66, w + 0.01, 0.14, 0.11, 0.1), 0.1);
  d = smin(d, ellipsoid(u - 0.1, y - 1.47, w - 0.09, 0.1, 0.11, 0.09), 0.07);
  // The piercing.
  const hole = (Math.hypot((u - 0.085) / 0.075, (y - 1.57) / 0.125) - 1) * 0.075;
  d = smax(d, -hole, 0.055);
  d = smin(d, cone(u, y, w, [0.0, 1.7, 0], [-0.03, 1.86, 0.005], 0.062, 0.05), 0.07);
  const hu = u + 0.045 + (y - 1.96) * 0.25;
  d = smin(d, ellipsoid(hu, y - 1.965, w - 0.005, 0.092, 0.135, 0.105), 0.035);
  // A ridge down the face and one incised line spiralling round the body.
  d = smin(d, cone(hu, y, w, [0, 2.03, 0.095], [0, 1.93, 0.115], 0.008, 0.014), 0.025);
  const line = y - 1.05 - u * 0.9 - w * 0.5;
  d += 0.009 * Math.exp(-((line / 0.012) ** 2));
  d += 0.0022 * Math.sin(u * 61 + y * 23) * Math.sin(w * 57 - y * 41);
  return smax(d, -y, 0.02);
};

/** About 2.2 m on a stone block. */
export function torsoSculpture(kit: Kit, room: number, at: V3, yaw: number): void {
  const s = shades(kit);
  const data = cached("torso", () =>
    sculpt(torsoField, [-0.46, -0.04, -0.42], [0.46, 2.14, 0.42], 0.011, 5800),
  );
  addRaw(kit, room, s.whiteStone, placed(data, [at[0], at[1] + 0.12, at[2]], yaw));
  const piece = new Piece();
  piece.of(kit.materials.darkMarble).box([0, 0.066, 0], [0.3, 0.056, 0.27], 0.008);
  piece.of(s.ink).box([0, 0.005, 0], [0.285, 0.005, 0.255]);
  piece.done(kit, room, at, yaw);
}

/** A band with half a twist, swept round a circle; u and v span the circle's plane. */
function moebius(m: Mesher, c: V3, u: V3, v: V3, radius: number, width: number, thick: number) {
  const n = cross(u, v);
  const section: V2[] = [];
  const corner = thick * 0.75;
  for (let q = 0; q < 4; q++) {
    const sx = q === 0 || q === 3 ? 1 : -1;
    const sy = q < 2 ? 1 : -1;
    for (let i = 0; i <= 3; i++) {
      const a = ((q + i / 3) * Math.PI) / 2;
      section.push([
        (sx * (width - corner * 2)) / 2 + Math.cos(a) * corner,
        (sy * (thick - corner * 1.5)) / 2 + Math.sin(a) * corner * 0.75,
      ]);
    }
  }
  const steps = 180;
  m.grid(
    range(steps + 1).map((i) => {
      const t = (i / steps) * TAU;
      const out = add(mul(u, Math.cos(t)), mul(v, Math.sin(t)));
      const [cs, sn] = [Math.cos(t / 2), Math.sin(t / 2)];
      const a = add(mul(out, cs), mul(n, sn));
      const b = add(mul(out, -sn), mul(n, cs));
      const centre = add(c, mul(out, radius));
      // Faces must look out: the section runs against the direction of travel.
      return section.map(([p, q]) => add(centre, add(mul(a, q), mul(b, p))));
    }),
    true,
  );
}

/** Two interlocked bronze bands on a stone base, 2.4 m. */
export function ringSculpture(kit: Kit, room: number, at: V3, yaw: number): void {
  const s = shades(kit);
  const piece = new Piece();
  piece.of(kit.materials.darkMarble).box([0, 0.23, 0], [0.34, 0.2, 0.34], 0.012);
  piece.of(s.ink).box([0, 0.015, 0], [0.31, 0.015, 0.31]);
  piece.of(kit.materials.marble).box([0, 0.455, 0], [0.37, 0.025, 0.37], 0.006);
  const bronze = piece.of(kit.materials.bronze);
  revolve(
    bronze,
    [
      [0, 0],
      [0, 0.15],
      [0.02, 0.15],
      [0.05, 0.08],
      [0.11, 0.055],
      [0.12, 0],
    ],
    24,
    [0, 0.48, 0],
    Y,
  );
  const lean: V3 = unit([1, 0, 0.45]);
  moebius(bronze, [0, 1.14, 0], lean, Y, 0.53, 0.2, 0.055);
  const other = unit(cross(lean, Y));
  const tilted = unit(add(Y, mul(lean, 0.22)));
  moebius(
    bronze,
    [0.06, 1.77, -0.03],
    unit(sub(other, mul(tilted, dot(other, tilted)))),
    tilted,
    0.49,
    0.17,
    0.05,
  );
  plate(piece, s, [0, 0.27, 0.34], ["CONJUNCTION II", "BRONZE - 1961"], 0.19);
  piece.done(kit, room, at, yaw);
}

/** An ammonite in its bed of rock on a steel stand, `height` m in all. */
export function ammonite(kit: Kit, room: number, at: V3, height: number, yaw: number): void {
  const s = shades(kit);
  const piece = new Piece();
  const h = height;
  const centre: V3 = [0, 0.56 * h, 0.02 * h];
  // The rock: an irregular slab with a rough face.
  const rim = (a: number): number =>
    h * (0.43 + 0.025 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 7) + 0.012 * hash(a * 9));
  const n = 40;
  const rows = [
    [0, -0.07],
    [0.82, -0.075],
    [0.97, -0.055],
    [1.0, 0.0],
    [0.93, 0.028],
    [0.7, 0.03],
    [0.45, 0.022],
    [0.2, 0.026],
    [0, 0.025],
  ].map(([r, z], j) =>
    range(n).map((i): V3 => {
      const a = (i / n) * TAU;
      const bump = r === 0 ? 0 : (hash(i, j) - 0.5) * 0.028 * h;
      return [
        Math.cos(a) * rim(a) * r! * 1.04,
        centre[1] + Math.sin(a) * rim(a) * r!,
        z! * h + bump,
      ];
    }),
  );
  piece.of(s.matrix).grid(rows, true);
  // The shell: a logarithmic spiral with ribs, swelling out of the rock.
  const turns = 2.9;
  const steps = 280;
  const across = 9;
  const grow = 0.152;
  const shell = range(steps + 1).map((i) => {
    const t = (i / steps) * turns * TAU;
    const r = h * 0.3 * Math.exp(grow * (t - turns * TAU));
    const a = t - turns * TAU - 0.4;
    const rib = Math.max(0, Math.sin(t * 27 + 0.6 * Math.sin(t))) ** 0.6;
    const half = r * 0.3;
    return range(across + 1).map((k): V3 => {
      // From the inner side over the back to the outer side.
      const q = (k / across) * Math.PI;
      const bend = 0.09 * Math.sin(q) * rib;
      const radial = r - Math.cos(q) * half * (1 + 0.1 * rib);
      const lift = Math.sin(q) ** 0.75 * half * (0.66 + 0.2 * rib) + 0.022 * h;
      return [
        centre[0] + Math.cos(a - bend) * radial,
        centre[1] + Math.sin(a - bend) * radial,
        centre[2] + lift,
      ];
    });
  });
  piece.of(s.fossil).grid(shell);
  piece.of(s.fossil).face(shell[steps]!, [-Math.sin(-0.4), Math.cos(-0.4), 0]);
  // The stand.
  piece
    .of(kit.materials.darkSteel)
    .box([0, 0.022 * h, -0.02 * h], [0.3 * h, 0.022 * h, 0.14 * h], 0.004);
  for (const x of [-0.17, 0.17]) {
    const steel = piece.of(kit.materials.steel);
    rod(steel, [x * h, 0.04 * h, -0.045 * h], [x * h, 0.19 * h, -0.045 * h], 0.012 * h);
    rod(steel, [x * h, 0.165 * h, -0.05 * h], [x * h, 0.165 * h, 0.04 * h], 0.009 * h);
    rod(steel, [x * h, 0.165 * h, 0.035 * h], [x * h, 0.2 * h, 0.035 * h], 0.009 * h);
  }
  piece.done(kit, room, at, yaw);
}

/** Old coins on a velvet board, 0.6 x 0.4 m. */
export function coinTray(kit: Kit, room: number, at: V3, yaw: number): void {
  const s = shades(kit);
  const piece = new Piece();
  const tilt = 0.012;
  piece.of(s.lacquer).box([0, 0.008, 0], [0.3, 0.008, 0.2], 0.003);
  piece.of(kit.materials.felt).box([0, 0.019, 0], [0.287, 0.004, 0.187], 0.002);
  for (const x of [-0.294, 0.294])
    piece.of(s.lacquer).box([x, 0.022, 0], [0.006, 0.009, 0.2], 0.002);
  for (const z of [-0.194, 0.194])
    piece.of(s.lacquer).box([0, 0.022, z], [0.288, 0.009, 0.006], 0.002);
  const metals = [s.goldCoin, s.silver, s.copperCoin];
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 4; k++) {
      const i = row * 4 + k;
      const c: V3 = [(k - 1.5) * 0.132, 0.023, (row - 1) * 0.118 - 0.012];
      const r = 0.029 + 0.01 * hash(i, 4);
      const m = piece.of(metals[row]!);
      // Struck by hand: never quite round, never quite flat.
      const rows = [
        [0, 0],
        [0.0006, 0.96],
        [0.005, 1.0],
        [0.0068, 0.93],
        [0.0062, 0.83],
        [0.0046, 0.8],
        [0.005, 0.4],
        [0.0052, 0],
      ].map(([y, q]) =>
        range(18).map((j): V3 => {
          const a = (j / 18) * TAU;
          const rr = r * q! * (1 + 0.045 * Math.sin(a * 2 + i) + 0.025 * (hash(i, j) - 0.5));
          return [
            c[0] + Math.sin(a) * rr,
            c[1] + y! + Math.sin(a) * rr * tilt,
            c[2] + Math.cos(a) * rr,
          ];
        }),
      );
      m.grid(rows, true);
      // A ruler's head in profile, or a star, and a ring of letters as dots.
      const top = c[1] + 0.0048;
      const face = i % 2 ? 1 : -1;
      const flatten = (p: V2, lift: number): V3 => [
        c[0] + p[0] * r * face,
        top + lift,
        c[2] - p[1] * r,
      ];
      const relief = (outline: readonly V2[], lift: number): void => {
        const low = outline.map((p) => flatten(p, 0));
        const mx = outline.reduce((a, p) => a + p[0], 0) / outline.length;
        const my = outline.reduce((a, p) => a + p[1], 0) / outline.length;
        const high = outline.map((p) =>
          flatten([mx + (p[0] - mx) * 0.72, my + (p[1] - my) * 0.72], lift),
        );
        m.grid(face > 0 ? [low, high] : [high, low], true);
        m.face(high, Y);
      };
      if (i % 3 !== 2) {
        relief(
          [
            [-0.2, -0.05],
            [0.02, -0.2],
            [0.2, -0.14],
            [0.19, -0.02],
            [0.31, 0.08],
            [0.2, 0.16],
            [0.18, 0.34],
            [-0.02, 0.45],
            [-0.24, 0.34],
            [-0.3, 0.14],
          ],
          0.0028,
        );
        relief(
          [
            [-0.45, -0.52],
            [0.3, -0.52],
            [0.1, -0.18],
            [-0.18, -0.08],
          ],
          0.002,
        );
      } else {
        relief(
          range(10).map((j): V2 => {
            const a = (-j / 10) * TAU;
            const q = j % 2 ? 0.2 : 0.55;
            return [Math.sin(a) * q * face, Math.cos(a) * q];
          }),
          0.0022,
        );
      }
      for (let j = 0; j < 16; j++) {
        const a = (j / 16) * TAU;
        if (j % 7 === 3) continue;
        const p: V3 = [c[0] + Math.sin(a) * r * 0.66, top, c[2] + Math.cos(a) * r * 0.66];
        m.box(p, [0.0014, 0.0012, 0.0022], 0, a);
      }
      piece.of(s.card).box([c[0], 0.0235, c[2] + 0.052], [0.026, 0.0008, 0.009]);
      for (let l = 0; l < 2; l++)
        piece
          .of(s.ink)
          .box([c[0], 0.0244, c[2] + 0.049 + l * 0.006], [0.019 - l * 0.006, 0.0002, 0.0011]);
    }
  }
  piece.done(kit, room, at, yaw);
}

// ---- Paintings ----

/** The pictures of the `pictures` layer: width over height, in the order of textures.wgsl. */
export const PICTURES = [
  { aspect: 1.5, title: "STORM OFF SKAGEN", by: "H. MORTENSEN 1874" },
  { aspect: 0.75, title: "ORANGE OVER PLUM", by: "R. ADLER 1957" },
  { aspect: 1.5, title: "MOON OVER THE LAKE", by: "E. SALMI 1891" },
  { aspect: 1.5, title: "COMPOSITION XIV", by: "L. VARGA 1926" },
  { aspect: 1.4, title: "VESSELS AND FRUIT", by: "C. DE WIT 1662" },
  { aspect: 0.75, title: "PORTRAIT OF A CLERK", by: "UNKNOWN - 1648" },
  { aspect: 1.4, title: "HILL TOWN", by: "J. ORTEGA 1913" },
  { aspect: 1.5, title: "THE GARDEN AT NIGHT", by: "M. LAURENT 1902" },
] as const;

/** Where the point (x right, y up, both 0..1) of a picture cut to `aspect` lies in the layer. */
function pictureUv(index: number, aspect: number, x: number, y: number): V2 {
  const own = PICTURES[index]!.aspect;
  // Crop the middle, so that nothing is stretched.
  const inset = 0.006;
  const cx = 0.5 + (x - 0.5) * Math.min(1, aspect / own) * (1 - 2 * inset);
  const cy = 0.5 + (y - 0.5) * Math.min(1, own / aspect) * (1 - 2 * inset);
  const col = index % 4;
  const row = index >> 2;
  return own > 1 ? [(col + cy) / 4, (row + cx) / 2] : [(col + cx) / 4, (row + 1 - cy) / 2];
}

/**
 * A framed canvas of `width` x `height` on a wall; the frame adds up to 0.11 m on each side and a
 * label hangs to the right. `at` is the canvas centre on the wall, `normalYaw` turns +Z into the
 * wall's normal. Even indices get gilt frames, odd ones black.
 */
export function painting(
  kit: Kit,
  room: number,
  at: V3,
  normalYaw: number,
  width: number,
  height: number,
  index: number,
): void {
  const s = shades(kit);
  const i = ((index % 8) + 8) % 8;
  const piece = new Piece();
  const gilt = i % 2 === 0;
  const hw = width / 2;
  const hh = height / 2;
  // (out from the canvas edge, off the wall)
  const mould: V2[] = gilt
    ? [
        [-0.006, 0.022],
        [-0.004, 0.034],
        [0.006, 0.038],
        [0.012, 0.031],
        [0.02, 0.031],
        [0.028, 0.04],
        [0.045, 0.047],
        [0.062, 0.062],
        [0.072, 0.072],
        [0.086, 0.074],
        [0.096, 0.066],
        [0.1, 0.05],
        [0.108, 0.044],
        [0.11, 0.002],
      ]
    : [
        [-0.006, 0.022],
        [-0.004, 0.046],
        [0.004, 0.052],
        [0.048, 0.052],
        [0.055, 0.045],
        [0.055, 0.002],
      ];
  const loop = (out: number, z: number): V3[] => [
    [-hw - out, -hh - out, z],
    [-hw - out, hh + out, z],
    [hw + out, hh + out, z],
    [hw + out, -hh - out, z],
  ];
  const frame = piece.of(gilt ? s.gilt : s.lacquer);
  for (let k = 1; k < mould.length; k++) {
    frame.grid([loop(...mould[k - 1]!), loop(...mould[k]!)], true);
  }
  if (!gilt) {
    const slip = piece.of(s.gilt);
    slip.grid([loop(-0.007, 0.03), loop(-0.006, 0.048)], true);
    slip.grid([loop(-0.006, 0.048), loop(0.006, 0.054)], true);
  }
  // Beading and corner leaves.
  if (gilt) {
    const corners = loop(0.016, 0.034);
    for (let e = 0; e < 4; e++) {
      const a = corners[e]!;
      const d = sub(corners[(e + 1) % 4]!, a);
      const count = Math.round(Math.hypot(...d) / 0.017);
      for (let k = 0; k < count; k++) bead(frame, add(a, mul(d, k / count)), 0.0068);
    }
    for (const [x, y] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ] as const) {
      const c: V3 = [x * (hw + 0.075), y * (hh + 0.075), 0.072];
      for (const [dx, dy] of [
        [-x, 0],
        [0, -y],
        [-x * 0.7, -y * 0.7],
      ] as const) {
        const path = range(7).map((k): V3 => {
          const t = k / 6;
          return add(c, [dx * t * 0.075, dy * t * 0.075, 0.002 - 0.012 * t * t]);
        });
        sweep(frame, path, (k) => 0.014 * Math.sin((k / 6) * 2.6 + 0.4), 6, 0.6, Z);
      }
      ball(frame, c, 0.017, 8);
    }
  }
  const px = hw + (gilt ? 0.11 : 0.055) + 0.14;
  plate(piece, s, [px, -height * 0.22, 0], [PICTURES[i]!.title, PICTURES[i]!.by], 0.18);
  piece.done(kit, room, at, normalYaw);

  const vertices = new Float32Array(32);
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].forEach(([x, y], k) => {
    const uv = pictureUv(i, width / height, x!, y!);
    vertices.set([(x! - 0.5) * width, (y! - 0.5) * height, 0.024, 0, 0, 1, ...uv], k * 8);
  });
  const data = { vertices, indices: new Uint32Array([0, 1, 2, 0, 2, 3]) };
  addRaw(kit, room, kit.materials.pictures, placed(data, at, normalYaw), false);
}

// ---- Furniture and fittings ----

/** A box plinth of oak slats on steel legs; `half` are its extents, `at` the middle of its foot. */
export function bench(kit: Kit, room: number, at: V3, half: V3, yaw = 0): void {
  const s = shades(kit);
  const along = half[0] >= half[2];
  const [long, deep] = along ? [half[0], half[2]] : [half[2], half[0]];
  const top = half[1] * 2;
  // The slats run along x of a mesh of their own, so that the grain follows them.
  const slats = new Mesher();
  const count = Math.max(2, Math.round(deep / 0.055));
  const pitch = (deep * 2) / count;
  for (let i = 0; i < count; i++) {
    const z = -deep + pitch * (i + 0.5);
    slats.box([0, top - 0.022, z], [long, 0.022, pitch / 2 - 0.006], 0.006);
  }
  const turn = yaw + (along ? 0 : Math.PI / 2);
  const transforms = kit.engine.createTransforms(1);
  const c = Math.cos(turn);
  const n = Math.sin(turn);
  transforms.write(new Float32Array([c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, ...at, 1]));
  kit.engine.addBatch({
    mesh: kit.engine.addMesh(slats.build(40)),
    material: kit.materials.oak,
    transforms,
    instances: new Uint32Array([0]),
    ...(room < 0 ? {} : { room }),
  });
  const piece = new Piece();
  const steel = piece.of(kit.materials.darkSteel);
  for (const x of [-long * 0.76, long * 0.76]) {
    steel.box([x, top - 0.056, 0], [0.028, 0.012, deep - 0.015], 0.003);
    for (const z of [-deep + 0.04, deep - 0.04])
      steel.box([x, (top - 0.068) / 2, z], [0.028, (top - 0.068) / 2, 0.009], 0.003);
    steel.box([x, 0.008, 0], [0.028, 0.008, deep - 0.015], 0.003);
  }
  for (const z of [-deep * 0.45, deep * 0.45])
    steel.box([0, top - 0.059, z], [long * 0.76, 0.014, 0.012], 0.003);
  for (let i = 0; i < count; i++)
    for (const x of [-long * 0.76, long * 0.76])
      rod(
        piece.of(s.iron),
        [x, top - 0.002, -deep + pitch * (i + 0.5)],
        [x, top + 0.0006, -deep + pitch * (i + 0.5)],
        0.006,
        8,
      );
  piece.done(kit, room, at, turn);
}

/** Brass posts at `from` and `to` (floor points) with a sagging red rope between them. */
export function ropeBarrier(kit: Kit, room: number, from: V3, to: V3): void {
  const s = shades(kit);
  const piece = new Piece();
  const brass = piece.of(s.brass);
  const post: V2[] = curve(
    [
      [0, 0],
      [0.001, 0.165],
      [0.016, 0.168],
      [0.032, 0.15],
      [0.045, 0.06],
      [0.075, 0.036],
      [0.12, 0.026],
      [0.9, 0.025],
      [0.92, 0.038],
      [0.945, 0.038],
      [0.955, 0.022],
      [0.975, 0.022],
      [0.99, 0.036],
      [1.012, 0.038],
      [1.032, 0.026],
      [1.042, 0],
    ],
    3,
  );
  const d = sub(to, from);
  const flat = unit([d[0], 0, d[2]]);
  for (const p of [from, to]) brass.lathe(post, 24, p, "y");
  const a = add(from, add(mul(flat, 0.07), [0, 0.93, 0]));
  const b = add(to, add(mul(flat, -0.07), [0, 0.93, 0]));
  const length = Math.hypot(...d);
  const sag = Math.min(0.2, length * 0.11);
  const path = range(29).map((i): V3 => {
    const t = i / 28;
    return add(add(a, mul(sub(b, a), t)), [0, -sag * 4 * t * (1 - t), 0]);
  });
  sweep(piece.of(kit.materials.felt), path, () => 0.024, 12, 1, Y);
  for (const [end, next, p] of [
    [path[0]!, path[1]!, from],
    [path[28]!, path[27]!, to],
  ] as const) {
    const t = unit(sub(next, end));
    revolve(
      brass,
      [
        [-0.012, 0],
        [-0.012, 0.018],
        [0, 0.029],
        [0.05, 0.028],
        [0.058, 0.022],
        [0.058, 0],
      ],
      16,
      end,
      t,
    );
    const ring: V3 = add(p, [0, 0.932, 0]);
    const side = end[0] === path[0]![0] && p === from ? 1 : -1;
    torus(brass, add(ring, mul(flat, side * 0.045)), unit(cross(flat, Y)), 0.016, 0.0045, 16, 6);
  }
  piece.done(kit, room, [0, 0, 0], 0);
}

/** A display plinth filling the box: recessed dark foot, chamfered body, label on its front. */
export function plinth(
  kit: Kit,
  room: number,
  centre: V3,
  half: V3,
  material: MaterialId = kit.materials.marble,
  yaw = 0,
): void {
  const s = shades(kit);
  const piece = new Piece();
  const gap = 0.045;
  const cap = 0.04;
  piece.of(s.ink).box([0, -half[1] + gap / 2, 0], [half[0] - 0.028, gap / 2, half[2] - 0.028]);
  piece
    .of(material)
    .box(
      [0, (gap - cap) / 2, 0],
      [half[0] - 0.008, half[1] - (gap + cap) / 2, half[2] - 0.008],
      0.006,
    );
  piece
    .of(kit.materials.darkMarble)
    .box([0, half[1] - cap / 2, 0], [half[0], cap / 2, half[2]], 0.006);
  const width = Math.min(0.2, half[0] * 1.2);
  plate(
    piece,
    s,
    [0, half[1] - cap - width * 0.4, half[2] - 0.008],
    ["CAT. NO. 0417", "ON LOAN"],
    width,
  );
  piece.done(kit, room, centre, yaw);
}

/** Steel edges, deck and lid rails of a glass case of these extents. The glass is the caller's. */
export function caseGlassFrame(kit: Kit, room: number, centre: V3, half: V3, yaw = 0): void {
  const s = shades(kit);
  const piece = new Piece();
  const steel = piece.of(kit.materials.steel);
  const [x, y, z] = half;
  const e = 0.007;
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) steel.box([0, sy * (y - e), sz * (z - e)], [x, e, e], 0.0025);
    for (const sx of [-1, 1]) steel.box([sx * (x - e), sy * (y - e), 0], [e, e, z - 2 * e], 0.0025);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) steel.box([sx * (x - e), 0, sz * (z - e)], [e, y - 2 * e, e], 0.0025);
  piece.of(kit.materials.darkSteel).box([0, -y - 0.022, 0], [x, 0.022, z], 0.005);
  piece.of(kit.materials.felt).box([0, -y + 0.006, 0], [x - 0.016, 0.006, z - 0.016], 0.003);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      rod(
        piece.of(s.iron),
        [sx * (x - 0.05), -y - 0.022, sz * z],
        [sx * (x - 0.05), -y - 0.022, sz * (z + 0.003)],
        0.007,
        10,
      );
  piece.done(kit, room, centre, yaw);
}

// ---- The steam engine ----

/** A bolted flange around the axis, centred at `c`. */
function flange(piece: Piece, s: Shades, m: Mesher, c: V3, axis: V3, r: number, t: number): void {
  revolve(
    m,
    [
      [-t / 2, 0],
      [-t / 2, r - 0.004],
      [-t / 2 + 0.004, r],
      [t / 2 - 0.004, r],
      [t / 2, r - 0.004],
      [t / 2, 0],
    ],
    12,
    c,
    axis,
  );
  const u = unit(cross(Math.abs(axis[1]) > 0.9 ? Z : Y, axis));
  const v = cross(axis, u);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    const p = add(c, add(mul(u, Math.cos(a) * r * 0.77), mul(v, Math.sin(a) * r * 0.77)));
    rod(
      piece.of(s.iron),
      add(p, mul(axis, -t / 2 - 0.009)),
      add(p, mul(axis, t / 2 + 0.009)),
      0.0085,
      6,
    );
  }
}

/**
 * A stationary steam engine on its bed, 2.6 x 1.7 x 1.2 m (x, y, z): flywheel, horizontal cylinder,
 * crosshead and governor.
 */
export function engine(kit: Kit, room: number, at: V3, yaw: number): void {
  const s = shades(kit);
  const piece = new Piece();
  const green = piece.of(s.engineGreen);
  const red = piece.of(s.engineRed);
  const steel = piece.of(kit.materials.steel);
  const iron = piece.of(s.iron);
  const brass = piece.of(s.brass);

  // Stone block and the cast bed on it.
  piece.of(kit.materials.stone).box([0, 0.08, 0], [1.3, 0.08, 0.58], 0.015);
  piece.of(s.ink).box([0, 0.163, 0], [1.27, 0.003, 0.56]);
  for (const z of [-0.2, 0.36]) {
    green.box([0.02, 0.29, z], [1.2, 0.012, 0.085], 0.003);
    green.box([0.02, 0.235, z], [1.2, 0.045, 0.025], 0.006);
    green.box([0.02, 0.18, z], [1.22, 0.014, 0.095], 0.004);
    for (let i = 0; i < 9; i++)
      rod(
        iron,
        [-1.12 + i * 0.285, 0.19, z + 0.062],
        [-1.12 + i * 0.285, 0.213, z + 0.062],
        0.014,
        6,
      );
  }
  for (const x of [-1.15, -0.3, 0.45, 1.18])
    green.box([x, 0.235, 0.08], [0.035, 0.045, 0.25], 0.008);

  // Flywheel.
  const wheel: V3 = [-0.66, 0.93, -0.36];
  revolve(
    green,
    [
      [-0.05, 0.575],
      [-0.075, 0.6],
      [-0.075, 0.665],
      [-0.06, 0.68],
    ],
    40,
    wheel,
    Z,
  );
  revolve(
    steel,
    [
      [-0.06, 0.68],
      [-0.05, 0.69],
      [0.05, 0.69],
      [0.06, 0.68],
    ],
    40,
    wheel,
    Z,
  );
  revolve(
    green,
    [
      [0.06, 0.68],
      [0.075, 0.665],
      [0.075, 0.6],
      [0.05, 0.575],
    ],
    40,
    wheel,
    Z,
  );
  revolve(
    red,
    [
      [0.05, 0.575],
      [0.02, 0.56],
      [-0.02, 0.56],
      [-0.05, 0.575],
    ],
    40,
    wheel,
    Z,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const path = range(9).map((k): V3 => {
      const t = k / 8;
      const r = 0.1 + t * 0.475;
      const b = a + 0.22 * Math.sin(t * Math.PI * 2) * 0.6;
      return [wheel[0] + Math.cos(b) * r, wheel[1] + Math.sin(b) * r, wheel[2]];
    });
    sweep(red, path, (k) => 0.052 - 0.02 * (k / 8) + (k === 0 || k === 8 ? 0.012 : 0), 8, 0.55, Z);
  }
  revolve(
    red,
    [
      [-0.1, 0],
      [-0.1, 0.085],
      [-0.085, 0.1],
      [-0.05, 0.135],
      [0.05, 0.135],
      [0.085, 0.1],
      [0.1, 0.085],
      [0.1, 0],
    ],
    32,
    wheel,
    Z,
  );
  // Shaft, bearings on pedestals and the crank.
  const axle: V3 = [wheel[0], wheel[1], 0];
  rod(steel, [axle[0], axle[1], -0.53], [axle[0], axle[1], 0.2], 0.042, 20);
  rod(brass, [axle[0], axle[1], -0.53], [axle[0], axle[1], -0.505], 0.052, 20);
  for (const z of [-0.2, 0.05]) {
    green.prism(
      [
        [-0.17, -0.63],
        [0.17, -0.63],
        [0.085, -0.04],
        [-0.085, -0.04],
      ],
      [axle[0], axle[1], z],
      X,
      Y,
      0.04,
    );
    green.box([axle[0], 0.31, z], [0.19, 0.02, 0.06], 0.006);
    flange(piece, s, green, [axle[0], axle[1], z], Z, 0.092, 0.095);
    revolve(
      brass,
      [
        [-0.062, 0],
        [-0.062, 0.06],
        [0.062, 0.06],
        [0.062, 0],
      ],
      20,
      [axle[0], axle[1], z],
      Z,
    );
    rod(brass, [axle[0], axle[1] + 0.085, z], [axle[0], axle[1] + 0.135, z], 0.018, 10);
    ball(brass, [axle[0], axle[1] + 0.143, z], 0.022, 10);
  }
  const angle = 0.9;
  const pin: V3 = [axle[0] + Math.cos(angle) * 0.19, axle[1] + Math.sin(angle) * 0.19, 0.2];
  const web = (m: Mesher): void => {
    const dir: V3 = unit(sub([pin[0], pin[1], 0], [axle[0], axle[1], 0]));
    const side = cross(Z, dir);
    m.prism(
      range(20).map((i): V2 => {
        const a = (i / 20) * TAU + Math.PI / 20;
        const [c, sn] = [Math.cos(a), Math.sin(a)];
        return c > 0 ? [0.19 + c * 0.055, sn * 0.055] : [c * 0.09, sn * 0.09];
      }),
      [axle[0], axle[1], 0.17],
      dir,
      side,
      0.025,
    );
  };
  web(iron);
  rod(steel, [pin[0], pin[1], 0.17], [pin[0], pin[1], 0.3], 0.028, 16);

  // Connecting rod to the crosshead, on its guides.
  const lineY = axle[1];
  const lineZ = 0.25;
  const slide: V3 = [pin[0] + Math.sqrt(0.62 ** 2 - (pin[1] - lineY) ** 2), lineY, lineZ];
  const big: V3 = [pin[0], pin[1], lineZ];
  sweep(
    steel,
    range(9).map((k) => add(big, mul(sub(slide, big), k / 8))),
    (k) => 0.022 + 0.01 * Math.sin((k / 8) * Math.PI),
    12,
    0.7,
    Y,
  );
  for (const [p, r] of [
    [big, 0.058],
    [slide, 0.042],
  ] as const) {
    revolve(
      brass,
      [
        [-0.034, 0],
        [-0.034, r - 0.006],
        [-0.028, r],
        [0.028, r],
        [0.034, r - 0.006],
        [0.034, 0],
      ],
      14,
      p,
      Z,
    );
    rod(iron, [p[0], p[1], p[2] - 0.045], [p[0], p[1], p[2] + 0.045], r * 0.42, 6);
  }
  iron.box([slide[0] + 0.035, lineY, lineZ], [0.06, 0.05, 0.05], 0.01);
  for (const y of [-0.066, 0.066]) {
    steel.box([0.16, lineY + y, lineZ], [0.2, 0.014, 0.062], 0.003);
    for (const x of [-0.02, 0.34])
      rod(iron, [x, lineY + y - 0.02, lineZ], [x, lineY + y + 0.024, lineZ], 0.014, 6);
  }
  for (const x of [-0.02, 0.34])
    green.box([x, (lineY - 0.08 + 0.3) / 2, lineZ], [0.028, (lineY - 0.38) / 2, 0.04], 0.008);

  // Piston rod, stuffing box and the lagged cylinder.
  rod(steel, [slide[0] + 0.08, lineY, lineZ], [0.52, lineY, lineZ], 0.022, 16);
  revolve(
    brass,
    [
      [0, 0],
      [0, 0.04],
      [0.02, 0.052],
      [0.05, 0.052],
      [0.06, 0.075],
      [0.1, 0.075],
      [0.1, 0],
    ],
    20,
    [0.4, lineY, lineZ],
    X,
  );
  const barrel: V3 = [0.5, lineY, lineZ];
  revolve(
    green,
    [
      [0.04, 0],
      [0.04, 0.175],
      [0.59, 0.175],
      [0.59, 0],
    ],
    28,
    barrel,
    X,
  );
  for (const x of [0.02, 0.61])
    flange(piece, s, green, [barrel[0] + x, lineY, lineZ], X, 0.215, 0.05);
  for (const x of [0.12, 0.315, 0.51])
    revolve(
      brass,
      [
        [-0.014, 0.174],
        [-0.01, 0.18],
        [0.01, 0.18],
        [0.014, 0.174],
      ],
      28,
      [barrel[0] + x, lineY, lineZ],
      X,
    );
  revolve(
    brass,
    [
      [0, 0],
      [0, 0.11],
      [0.025, 0.1],
      [0.05, 0.065],
      [0.062, 0.02],
      [0.062, 0],
    ],
    24,
    [1.135, lineY, lineZ],
    X,
  );
  for (const x of [0.62, 1.0]) {
    green.box([x, 0.535, lineZ], [0.055, 0.23, 0.11], 0.012);
    green.box([x, 0.315, lineZ], [0.085, 0.017, 0.16], 0.005);
  }
  // Valve chest with a bolted lid and oil cups.
  green.box([0.815, lineY + 0.21, lineZ], [0.21, 0.06, 0.115], 0.012);
  iron.box([0.815, lineY + 0.278, lineZ], [0.225, 0.012, 0.128], 0.004);
  for (let i = 0; i < 5; i++)
    for (const z of [-0.106, 0.106])
      rod(
        steel,
        [0.62 + i * 0.0975, lineY + 0.28, lineZ + z],
        [0.62 + i * 0.0975, lineY + 0.305, lineZ + z],
        0.009,
        6,
      );
  for (const x of [0.73, 0.9]) {
    rod(brass, [x, lineY + 0.29, lineZ], [x, lineY + 0.34, lineZ], 0.012, 10);
    revolve(
      brass,
      [
        [0, 0],
        [0.002, 0.028],
        [0.045, 0.032],
        [0.05, 0.02],
        [0.065, 0.008],
        [0.072, 0],
      ],
      16,
      [x, lineY + 0.335, lineZ],
      Y,
    );
  }

  // Steam pipe from the floor with a valve, and the exhaust.
  const bend = (a: V3, corner: V3, b: V3): V3[] => {
    const inA = add(corner, mul(unit(sub(a, corner)), 0.09));
    const inB = add(corner, mul(unit(sub(b, corner)), 0.09));
    return range(5).map((i): V3 => {
      const t = i / 4;
      return add(add(mul(inA, (1 - t) ** 2), mul(corner, 2 * t * (1 - t))), mul(inB, t * t));
    });
  };
  const top: V3 = [0.815, 1.42, lineZ];
  const back: V3 = [0.815, 1.42, -0.42];
  const floor: V3 = [0.815, 0.17, -0.42];
  brass.pipe(
    [
      [0.815, lineY + 0.28, lineZ],
      ...bend([0.815, 1.2, lineZ], top, back),
      ...bend(top, back, floor),
      floor,
    ],
    0.04,
    12,
  );
  for (const [c, axis] of [
    [[0.815, lineY + 0.3, lineZ], Y],
    [[0.815, 0.6, -0.42], Y],
    [[0.815, 0.18, -0.42], Y],
    [[0.815, 1.42, -0.1], Z],
  ] as const)
    flange(piece, s, iron, c, axis, 0.075, 0.028);
  revolve(
    iron,
    [
      [-0.075, 0],
      [-0.075, 0.045],
      [-0.04, 0.066],
      [0.04, 0.066],
      [0.075, 0.045],
      [0.075, 0],
    ],
    20,
    [0.815, 0.95, -0.42],
    Y,
  );
  rod(steel, [0.815, 0.95, -0.42], [0.99, 0.95, -0.42], 0.012);
  torus(red, [1.0, 0.95, -0.42], X, 0.095, 0.011, 24, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    rod(
      red,
      [1.0, 0.95, -0.42],
      [1.0, 0.95 + Math.cos(a) * 0.095, -0.42 + Math.sin(a) * 0.095],
      0.007,
      6,
    );
  }
  ball(brass, [1.0, 0.95, -0.42], 0.022, 10);
  iron.pipe(
    [
      [1.0, lineY - 0.14, lineZ],
      ...bend([1.0, 0.6, lineZ], [1.21, 0.62, lineZ], [1.21, 0.17, lineZ]),
      [1.21, 0.17, lineZ],
    ],
    0.05,
    12,
  );
  flange(piece, s, iron, [1.21, 0.185, lineZ], Y, 0.09, 0.028);

  // Governor: spindle, arms and the two balls, driven by a bevel pair.
  const g: V3 = [0.22, 0.3, -0.24];
  revolve(
    green,
    [
      [0, 0],
      [0, 0.13],
      [0.03, 0.13],
      [0.06, 0.07],
      [0.5, 0.042],
      [0.56, 0.065],
      [0.6, 0.065],
      [0.6, 0],
    ],
    24,
    g,
    Y,
  );
  rod(steel, [g[0], 0.88, g[2]], [g[0], 1.5, g[2]], 0.016, 12);
  revolve(
    brass,
    [
      [0, 0],
      [0, 0.03],
      [0.015, 0.042],
      [0.06, 0.042],
      [0.075, 0.03],
      [0.075, 0],
    ],
    16,
    [g[0], 1.04, g[2]],
    Y,
  );
  for (const side of [-1, 1]) {
    const pivot: V3 = [g[0] + side * 0.028, 1.44, g[2]];
    const fly: V3 = [g[0] + side * 0.2, 1.26, g[2]];
    rod(steel, pivot, fly, 0.009, 8);
    rod(
      steel,
      add(pivot, mul(sub(fly, pivot), 0.55)),
      [g[0] + side * 0.035, 1.105, g[2]],
      0.007,
      8,
    );
    ball(brass, fly, 0.058, 12);
    ball(iron, pivot, 0.016, 8);
  }
  revolve(
    brass,
    [
      [0, 0],
      [0, 0.032],
      [0.025, 0.032],
      [0.05, 0.012],
      [0.075, 0.016],
      [0.088, 0],
    ],
    16,
    [g[0], 1.49, g[2]],
    Y,
  );
  revolve(
    iron,
    [
      [0, 0],
      [0, 0.085],
      [0.015, 0.09],
      [0.05, 0.055],
      [0.05, 0],
    ],
    16,
    [g[0], 0.9, g[2]],
    Y,
  );
  rod(steel, [-0.3, 0.9, g[2]], [g[0] - 0.06, 0.9, g[2]], 0.014, 10);
  revolve(
    iron,
    [
      [0, 0],
      [0, 0.075],
      [0.04, 0.05],
      [0.04, 0],
    ],
    16,
    [g[0] - 0.11, 0.9, g[2]],
    X,
  );
  revolve(
    brass,
    [
      [-0.025, 0.02],
      [-0.025, 0.085],
      [-0.012, 0.072],
      [0.012, 0.072],
      [0.025, 0.085],
      [0.025, 0.02],
    ],
    16,
    [-0.3, 0.9, g[2]],
    X,
  );

  // Maker's plate on the bed.
  plate(piece, s, [0.62, 0.235, 0.448], ["BOLLINCKX - 1887", "NO. 214  -  35 H.P."], 0.34);
  piece.done(kit, room, at, yaw);
}
