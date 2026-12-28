/** The land that rushes by: in layers, each at its own speed, so that what is far seems much farther than it is. */
import type { MaterialId, MeshData, Transforms } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice, hills } from "../../look/noise";
import { limb } from "../foes/shape";
import { BED, lantern, type P2, type Palette, slab, SPEED, tea, X, Y } from "./plan";

/** Where the lake is, and how high its water stands. */
export const WATER = -13;
const [SHORE, FAR] = [-66, -205];
/** Seen from the camera the moon stands here: a little to the left, over the far hills. */
export const MOON: V3 = [-0.2, 0.125, -1];

/** x at home, y, z, yaw, size, and how much taller. */
type Spot = readonly [number, number, number, number, number, number?];
interface Row {
  home: Float64Array;
  span: number;
  speed: number;
  /** Lies on the water and points at whoever looks: [z, size], else null. */
  flat: Float64Array | null;
  matrices: Float32Array<ArrayBuffer>;
  transforms: Transforms;
}

/** Things that go by for ever: whatever leaves on the left comes again on the right, out of sight. */
export class Passing {
  private readonly rows: Row[] = [];
  constructor(private readonly kit: Kit) {}
  add(model: Model, spots: readonly Spot[], speed: number, span: number, crease = 40): void {
    this.meshes(model.meshes(crease), spots, speed, span);
  }
  meshes(
    meshes: readonly (readonly [MaterialId, MeshData])[],
    spots: readonly Spot[],
    speed: number,
    span: number,
    towards = false,
  ): void {
    if (spots.length === 0) return;
    const { engine } = this.kit;
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([, y, z, yaw, size, tall = 1], i) => {
      const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
      matrices.set([c, 0, -s, 0, 0, size * tall, 0, 0, s, 0, c, 0, 0, y, z, 1], i * 16);
    });
    const transforms = engine.createTransforms(spots.length);
    transforms.write(matrices);
    const instances = Uint32Array.from(spots, (_, i) => i);
    for (const [material, data] of meshes)
      engine.addBatch({
        mesh: engine.addMesh(data),
        material,
        transforms,
        instances,
        castsShadow: false,
      });
    this.rows.push({
      home: Float64Array.from(spots, ([x]) => x),
      span,
      speed,
      flat: towards ? Float64Array.from(spots, ([, , z]) => z) : null,
      matrices,
      transforms,
    });
  }
  update(time: number, cx: number): void {
    const { position } = this.kit.engine.camera;
    for (const { home, span, speed, flat, matrices, transforms } of this.rows) {
      for (let i = 0; i < home.length; i++) {
        const x = passing(home[i]!, speed, span, time, cx);
        const o = i * 16;
        matrices[o + 12] = x;
        // Sheared, so that in the picture it runs straight down.
        if (flat) matrices[o + 8] = (position[0]! - x) / (position[2]! - flat[i]!);
      }
      transforms.write(matrices);
    }
  }
}
/** Where something is that starts at `home` and comes again every `span`. */
export const passing = (
  home: number,
  speed: number,
  span: number,
  time: number,
  cx: number,
): number => {
  const from = cx - span / 2;
  const at = (home - speed * time - from) % span;
  return from + (at < 0 ? at + span : at);
};

/** Of lamps beside the track: how far apart, and where their flame is. */
export const POSTS = { apart: 78, z: -14.6, y: 6.4, count: 3 } as const;

function track(kit: Kit, p: Palette, long: number): Model {
  const { stuff } = kit;
  const m = new Model();
  const stones = stuff.of("gravel", 0x9a9690, { tiling: 0.36 });
  const grass = stuff.of("gravel", 0x2f3d2c, { tiling: 0.16 });
  const half = long / 2;
  const line: P2[] = [
    [-34.5, -8.6],
    [-30, -7.6],
    [-24, -7.4],
    [-18.4, -7.1],
    [-14.6, BED - 0.1],
    [-13, BED],
    [5.2, BED],
    [8, -6.6],
    [30, -7],
  ];
  const rows = 14;
  const at = (i: number, [z, y]: P2): V3 => {
    const x = -half + (long * i) / rows;
    // The same at both ends, so that one piece goes on in the next.
    const a = (i / rows) * Math.PI * 2;
    const rough = z < -17 || z > 7 ? 0.35 * Math.sin(a + z) + 0.2 * Math.sin(2 * a + z * 2) : 0;
    return [x, y + rough, z];
  };
  for (let i = 0; i < rows; i++)
    for (let k = 1; k < line.length; k++) {
      const green = k < 4 || k > 7;
      m.round(green ? grass : stones).grid([
        [at(i, line[k - 1]!), at(i, line[k]!)],
        [at(i + 1, line[k - 1]!), at(i + 1, line[k]!)],
      ]);
    }
  const n = Math.round(long / 1.7);
  const r = dice(4);
  for (let i = 0; i < n; i++)
    for (const c of [0, -9.6]) {
      const x = -half + (long * (i + 0.5)) / n;
      slab(
        m,
        r() < 0.5 ? p.dark : p.plank,
        [x - 0.32, x + 0.32],
        [BED - 0.1, BED + 0.14],
        [c - 2.7 - r(0, 0.12), c + 2.7 + r(0, 0.12)],
        0.03,
      );
    }
  // A fence of wires where the meadow begins.
  for (let i = 0; i < 5; i++) {
    const x = -half + (long * (i + 0.5)) / 5;
    slab(m, p.dark, [x - 0.13, x + 0.13], [-7.6, -5], [-19.6, -19.35]);
  }
  return m;
}

/** Leaves on the skin of a crown: they break up its outline against the light. */
function leaves(m: Model, material: MaterialId, at: V3, r: V3, seed: number, n: number): void {
  const d = dice(seed + 400);
  const f = m.flat(material);
  for (let i = 0; i < n; i++) {
    const y = d(-0.7, 1);
    const q = Math.sqrt(1 - y * y);
    const a = d(0, 6.283);
    const k = d(0.9, 1.1);
    const p: V3 = [
      at[0] + Math.sin(a) * q * r[0] * k,
      at[1] + y * r[1] * k,
      at[2] + Math.cos(a) * q * r[2] * k,
    ];
    const size = d(0.16, 0.34);
    const b = d(0, 6.283);
    const [u, v]: [V3, V3] = [
      [Math.cos(b) * size, Math.sin(b) * size, d(-0.2, 0.2)],
      [-Math.sin(b) * size * 0.6, Math.cos(b) * size * 0.6, d(-0.2, 0.2)],
    ];
    const four: V3[] = [
      [p[0] - u[0], p[1] - u[1], p[2] - u[2]],
      [p[0] - v[0], p[1] - v[1], p[2] - v[2]],
      [p[0] + u[0], p[1] + u[1], p[2] + u[2]],
      [p[0] + v[0], p[1] + v[1], p[2] + v[2]],
    ];
    f.face(four, [0, 0.3, 1]);
  }
}
/** A crown of leaves, or a bush: lumps on lumps. */
function crown(m: Model, material: MaterialId, at: V3, r: V3, seed: number, sides = 11): void {
  ball(m.round(material), at, r, sides, 1, ([x, y, z]) => {
    const k =
      1 +
      0.28 * hills((x / r[0]) * 2.1 + seed, (y / r[1]) * 2.1 + (z / r[2]) * 1.4, seed) +
      0.12 * hills((x / r[0]) * 5 + seed, (y / r[1]) * 5 - (z / r[2]) * 3, seed + 9);
    return [x * k, y * k, z * k];
  });
}
/** Its foot is the origin; ten units high. */
function conifer(material: MaterialId, trunk: MaterialId, seed: number, tiers = 8): Model {
  const m = new Model();
  const r = dice(seed);
  m.round(trunk).lathe(
    [
      [-0.4, 0.3],
      [3, 0.2],
    ],
    5,
    [0, 0, 0],
    "y",
  );
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const y = 1 + 7.6 * t;
    const wide = 2.3 * (1 - t) ** 0.85 + 0.3;
    const n = 11;
    const turn = r(0, 6);
    const rim = Array.from({ length: n * 2 }, (_, k): V3 => {
      const a = (k / (n * 2)) * Math.PI * 2 + turn;
      const q = wide * (k % 2 ? 0.6 : 1) * r(0.74, 1.12);
      return [Math.sin(a) * q, y - (k % 2 ? -0.2 : 0.3) - 0.1 * q, Math.cos(a) * q];
    });
    const top: V3 = [0, y + 2 - 0.5 * t, 0];
    for (let k = 0; k < rim.length; k++) {
      m.flat(material).tri(rim[k]!, rim[(k + 1) % rim.length]!, top);
      m.flat(material).tri(rim[(k + 1) % rim.length]!, rim[k]!, [0, y + 0.5, 0]);
    }
  }
  return m;
}
function oak(material: MaterialId, trunk: MaterialId, seed: number): Model {
  const m = new Model();
  const r = dice(seed);
  limb(
    m.round(trunk),
    [
      [0, -0.6, 0],
      [0.1, 2, 0],
      [-0.1, 4.6, 0],
    ],
    [0.55, 0.36, 0.3],
    7,
  );
  for (const s of [-1, 1])
    limb(
      m.round(trunk),
      [
        [0, 2.6, 0],
        [s * 1.2, 4.2, 0.2],
        [s * 1.9, 5.4, 0.2],
      ],
      [0.24, 0.17, 0.1],
      6,
    );
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const q = i === 0 ? 0 : r(1.3, 2.3);
    const s = r(1.2, 1.9);
    crown(
      m,
      material,
      [Math.sin(a) * q, 6 + r(-0.9, 1.5), Math.cos(a) * q * 0.8],
      [s, s * 0.8, s],
      seed * 9 + i,
      12,
    );
    leaves(
      m,
      material,
      [Math.sin(a) * q, 6 + (i % 3) * 0.6, Math.cos(a) * q * 0.8],
      [s, s, s],
      seed * 9 + i,
      130,
    );
  }
  return m;
}

/** A post with four wires that sag to the next one. */
function telegraph(
  kit: Kit,
  p: Palette,
  gap: number,
): { post: Model; wires: [MaterialId, MeshData] } {
  const m = new Model();
  const glass = kit.stuff.plain({ baseColor: [0.1, 0.3, 0.27], roughness: 0.1, clearcoat: 1 });
  limb(
    m.round(p.dark),
    [
      [0, -8, 0],
      [0.03, 4, 0],
      [0, 14.4, 0],
    ],
    [0.27, 0.22, 0.17],
    9,
  );
  const thin = 0.026;
  const wires = new Mesher();
  for (const y of [13.6, 12.5]) {
    slab(m, p.dark, [-0.1, 0.1], [y - 0.12, y + 0.12], [-1.5, 1.5], 0.02);
    for (const z of [-1.3, 1.3]) {
      m.round(glass).lathe(
        [
          [y + 0.12, 0.05],
          [y + 0.2, 0.15],
          [y + 0.36, 0.13],
          [y + 0.5, 0.07],
          [y + 0.52, 0],
        ],
        10,
        [0, 0, z],
        "y",
      );
      wires.pipe(
        Array.from({ length: 11 }, (_, i): V3 => {
          const t = i / 10;
          return [gap * t, y + 0.4 - 4 * t * (1 - t), z];
        }),
        thin,
        5,
      );
    }
  }
  // Drawn as lines: never thinner than a pixel.
  const data = wires.build(80);
  for (let i = 0; i < data.vertices.length; i += 8) {
    data.vertices[i + 6] = thin;
    data.vertices[i + 7] = 0;
  }
  const dark = kit.stuff.plain({ baseColor: [0.02, 0.018, 0.02], roughness: 0.6, lines: true });
  return { post: m, wires: [dark, data] };
}

function house(kit: Kit, p: Palette, seed: number): Model {
  const m = new Model();
  const r = dice(seed);
  const { stuff } = kit;
  const wall = stuff.of("clay", [0x8d8676, 0x7b7f86, 0x94806c][seed % 3]!, { tiling: 0.1 });
  const roof = stuff.plain({ baseColor: [0.06, 0.055, 0.07], roughness: 0.55 });
  const [w, d, h, up] = [r(4.4, 6.4), 4.2, r(5, 7.4), r(3.6, 5)];
  slab(m, wall, [-w, w], [-4, h], [-d, d]);
  m.flat(wall).prism(
    [
      [-d, h],
      [d, h],
      [0, h + up],
    ],
    [0, 0, 0],
    [0, 0, 1],
    Y,
    w,
  );
  for (const s of [-1, 1])
    m.flat(roof).face(
      [
        [-w - 0.6, h - 0.4, s * (d + 0.5)],
        [w + 0.6, h - 0.4, s * (d + 0.5)],
        [w + 0.6, h + up + 0.25, 0],
        [-w - 0.6, h + up + 0.25, 0],
      ],
      [0, 1, s],
    );
  slab(m, wall, [w * 0.4, w * 0.4 + 1.1], [h, h + up + 1.4], [-1, 0.1]);
  const n = Math.round(w / 1.6);
  for (let f = 0; f < 2; f++)
    for (let i = 0; i < n; i++) {
      const c = -w + (2 * w * (i + 0.5)) / n;
      const lit = r();
      slab(
        m,
        lit < 0.55 ? p.pane : lit < 0.72 ? p.low : p.soot,
        [c - 0.5, c + 0.5],
        [1 + f * 2.8, 2.6 + f * 2.8],
        [d, d + 0.05],
      );
    }
  return m;
}
/** Eight corners of a steeple's roof. */
const eaves = (r: number, y: number): V3[] =>
  Array.from({ length: 8 }, (_, k): V3 => {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    return [-7.3 + Math.sin(a) * r, y, Math.cos(a) * r];
  });

function church(kit: Kit, p: Palette): Model {
  const m = house(kit, p, 6);
  const wall = kit.stuff.of("clay", 0x9a9488, { tiling: 0.1 });
  const roof = kit.stuff.plain({ baseColor: [0.05, 0.06, 0.075], roughness: 0.45 });
  slab(m, wall, [-9.6, -5], [-4, 17], [-2.3, 2.3]);
  slab(m, wall, [-9.9, -4.7], [16.6, 17.3], [-2.6, 2.6]);
  m.flat(roof).grid([eaves(3, 17.2), eaves(1.9, 20), eaves(0.05, 33)], true);
  slab(m, p.pane, [-7.75, -6.85], [12, 14.6], [2.3, 2.36]);
  slab(m, p.pane, [-7.75, -6.85], [5, 7.4], [2.3, 2.36]);
  return m;
}

/** Height of the far shore; the same after every 330 units. */
const LONG = 330;
function slopeAt(x: number, z: number): number {
  const a = (x / LONG) * Math.PI * 2;
  const back = Math.min(1, Math.max(0, (FAR + 3 - z) / 62));
  const swell = 0.6 + 0.24 * Math.sin(a + 0.8) + 0.16 * Math.sin(3 * a + 2);
  return (
    WATER -
    0.8 +
    3 * Math.min(1, back * 9) +
    17 * back ** 1.3 * swell +
    0.9 * Math.sin(7 * a + z * 0.12) * back
  );
}

const ARCH = 13.5;
/** Eleven arches over an arm of the lake, both ends in wooded hills. */
function viaduct(kit: Kit): Model {
  const m = new Model();
  const stone = kit.stuff.of("brick", 0x5c5a62, { tiling: 0.1 });
  const cope = kit.stuff.of("clay", 0xb8b8c0, { tiling: 0.12 });
  const n = 11;
  const deck = 4.6;
  const [half, pier] = [ARCH / 2, 1.55];
  for (let i = 0; i < n; i++) {
    const c = (i - (n - 1) / 2) * ARCH;
    slab(m, stone, [c - half - pier, c - half + pier], [WATER - 1, -6], [-1.8, 1.8]);
    slab(m, cope, [c - half - pier - 0.3, c - half + pier + 0.3], [-6.4, -5.8], [-2.1, 2.1]);
    const r = half - pier;
    const steps = 14;
    for (let k = 0; k < steps; k++) {
      const [a, b] = [(k / steps) * Math.PI, ((k + 1) / steps) * Math.PI];
      const [xa, xb] = [c + Math.cos(a) * r, c + Math.cos(b) * r];
      const [ya, yb] = [-5.9 + Math.sin(a) * r * 1.35, -5.9 + Math.sin(b) * r * 1.35];
      for (const s of [-1, 1])
        m.flat(stone).face(
          [
            [xa, ya, s * 1.8],
            [xb, yb, s * 1.8],
            [xb, deck, s * 1.8],
            [xa, deck, s * 1.8],
          ],
          [0, 0, s],
        );
      m.flat(stone).face(
        [
          [xa, ya, -1.8],
          [xb, yb, -1.8],
          [xb, yb, 1.8],
          [xa, ya, 1.8],
        ],
        [-Math.cos(a), -1, 0],
      );
    }
    for (const s of [-1, 1])
      slab(
        m,
        stone,
        [c + s * half - (s > 0 ? pier : 0), c + s * half + (s > 0 ? 0 : pier)],
        [-6, deck],
        [-1.8, 1.8],
      );
  }
  const long = (n * ARCH) / 2;
  slab(m, cope, [-long - 20, long + 20], [deck, deck + 0.5], [-2.3, 2.3]);
  for (const s of [-1, 1])
    slab(m, stone, [-long - 20, long + 20], [deck + 0.5, deck + 1.5], [s * 2 - 0.2, s * 2 + 0.2]);
  return m;
}
const OVER = { span: 560, speed: 5, z: -97, home: 40, long: 62 } as const;

/** Another train, far off, that nobody will ever meet: an engine and six coaches of light. */
function other(p: Palette): Model {
  const m = new Model();
  for (let i = 0; i < 6; i++) {
    const x = -i * 9.6;
    slab(m, p.black, [x - 9.1, x], [0.2, 3.6], [-1.2, 1.2], 0.1);
    for (let k = 0; k < 7; k++)
      slab(m, p.pane, [x - 8.6 + k * 1.2, x - 7.8 + k * 1.2], [1.7, 2.9], [1.2, 1.26]);
  }
  slab(m, p.black, [0.6, 3.6], [0.2, 4.2], [-1.2, 1.2], 0.1);
  m.round(p.black).lathe(
    [
      [3.6, 0],
      [3.6, 1.3],
      [10, 1.3],
      [10, 0],
    ],
    12,
    [0, 2.2, 0],
    "x",
  );
  slab(m, p.black, [8.4, 9.2], [3, 5], [-0.4, 0.4]);
  slab(m, p.lamp, [10, 10.1], [2.8, 3.4], [-0.3, 0.3]);
  slab(m, p.ember, [1.2, 3], [2.2, 3.5], [1.2, 1.26]);
  return m;
}

export interface Land {
  update(time: number, cx: number): void;
  /** Where the lamps beside the track are now. */
  readonly lamps: Float32Array;
  /** The other train: its place, and whether it is seen. */
  readonly other: { x: number; y: number; z: number; seen: boolean };
}

export function buildLand(kit: Kit, p: Palette, lean: boolean): Land {
  const { stuff, engine } = kit;
  const go = new Passing(kit);
  const bark = stuff.plain({ baseColor: [0.035, 0.028, 0.026], roughness: 0.95 });
  const leaf = [
    stuff.plain({ baseColor: [0.03, 0.055, 0.036], roughness: 0.8 }),
    stuff.plain({ baseColor: [0.045, 0.06, 0.03], roughness: 0.8 }),
  ];
  const needle = stuff.plain({ baseColor: [0.018, 0.038, 0.034], roughness: 0.85 });
  const dusk = stuff.plain({ baseColor: [0.02, 0.036, 0.042], roughness: 0.95 });

  // Beside the track, as fast as the train is.
  const long = 25.5;
  go.add(
    track(kit, p, long),
    Array.from({ length: 5 }, (_, i): Spot => [i * long, 0, 0, 0, 1]),
    SPEED,
    long * 5,
    30,
  );
  const gap = 32;
  const { post, wires } = telegraph(kit, p, gap);
  const poles = Array.from({ length: 5 }, (_, i): Spot => [i * gap + 9, 0, -16.4, 0, 1]);
  go.add(post, poles, SPEED, gap * 5);
  go.meshes([wires], poles, SPEED, gap * 5);
  const lamp = new Model();
  limb(
    lamp.round(p.iron),
    [
      [0, -5.2, 0],
      [0, 7, 0],
      [0.1, 7.7, 0.1],
      [0.5, 7.95, 0.5],
      [0.9, 7.6, 0.9],
    ],
    [0.2, 0.13, 0.1, 0.08, 0.07],
    9,
  );
  lantern(lamp, tea(p), [0.9, 7.55, 0.9], 1.7);
  go.add(
    lamp,
    Array.from({ length: POSTS.count }, (_, i): Spot => [i * POSTS.apart, 0, POSTS.z, 0, 1]),
    SPEED,
    POSTS.apart * POSTS.count,
  );
  const r = dice(77);
  for (let k = 0; k < 3; k++) {
    const m = new Model();
    for (let i = 0; i < 4; i++) {
      const at: V3 = [r(-1.6, 1.6), r(0.5, 1.4), r(-0.8, 0.8)];
      const size: V3 = [r(1, 1.6), r(0.9, 1.4), r(0.9, 1.3)];
      crown(m, leaf[(k + i) % 2]!, at, size, k * 7 + i, 12);
      leaves(m, leaf[(k + i) % 2]!, at, size, k * 7 + i, 170);
    }
    go.add(
      m,
      Array.from({ length: 9 }, (_, i): Spot => [
        i * 15 + r(0, 12),
        -7.4,
        r(-31, -21),
        r(0, 6),
        r(0.8, 1.9),
      ]),
      SPEED,
      135,
      60,
    );
  }
  // The hut of a signalman, seldom, its window lit.
  const hut = new Model();
  slab(hut, p.red, [-2.6, 2.6], [-7.6, -2.4], [-2, 2], 0.04);
  slab(hut, p.cream, [-2.75, 2.75], [-2.4, 0.4], [-2.15, 2.15], 0.03);
  for (const c of [-1.9, -0.63, 0.63, 1.9])
    slab(hut, p.pane, [c - 0.5, c + 0.5], [-1.8, 0], [2.15, 2.2]);
  hut.flat(p.rib).prism(
    [
      [-3.2, 0.4],
      [3.2, 0.4],
      [0, 2.2],
    ],
    [0, 0, 0],
    X,
    Y,
    2.6,
  );
  slab(hut, p.dark, [1.4, 1.9], [1, 3], [-0.3, 0.3]);
  go.add(hut, [[150, 0, -24, 0, 1]], SPEED, 390);

  // Meadow down to the lake, trees on it.
  const meadow = new Model();
  const field = stuff.of("gravel", 0x28362c, { tiling: 0.07 });
  const [tile, nx, nz] = [90, 18, 12];
  const down = (x: number, z: number): number => {
    const t = (-33 - z) / (-33 - SHORE);
    const a = (x / tile) * Math.PI * 2;
    return (
      -7.9 +
      1.7 * Math.sin(Math.min(1, t * 1.7) * Math.PI) -
      (5.6 + 0.6 * Math.sin(a * 2)) * Math.max(0, t) ** 2.2 +
      0.6 * Math.sin(a + t * 4) * t
    );
  };
  meadow.round(field).grid(
    Array.from({ length: nx + 1 }, (_, i) =>
      Array.from({ length: nz + 1 }, (__, k): V3 => {
        const [x, z] = [-tile / 2 + (tile * i) / nx, SHORE - 3 + ((SHORE + 36) * -1 * k) / nz];
        return [x, down(x, z), z];
      }),
    ),
  );
  go.add(
    meadow,
    Array.from({ length: 4 }, (_, i): Spot => [i * tile, 0, 0, 0, 1]),
    9,
    tile * 4,
    60,
  );
  const trees = lean ? 7 : 11;
  for (let k = 0; k < 4; k++) {
    const m = k < 2 ? conifer(needle, bark, k + 3) : oak(leaf[k % 2]!, bark, k + 5);
    go.add(
      m,
      Array.from({ length: trees }, (_, i): Spot => {
        // In groves, with a view between them.
        const grove = Math.floor(i / 3) * (360 / Math.ceil(trees / 3)) + k * 13;
        const [x, z] = [grove + r(-9, 9), r(SHORE + 5, -42)];
        return [x, down(x, z) - 0.2, z, r(0, 6), r(0.85, 1.35)];
      }),
      9,
      360,
      50,
    );
  }

  // The lake: still, dark, with the sky in it.
  const lake = new Model();
  const water = stuff.plain({ baseColor: [0.006, 0.011, 0.022], roughness: 0.05 });
  lake.flat(water).face(
    [
      [-420, WATER, SHORE + 6],
      [700, WATER, SHORE + 6],
      [700, WATER, FAR - 12],
      [-420, WATER, FAR - 12],
    ],
    [0, 1, 0],
  );
  kit.place(lake, false);
  const crossing = viaduct(kit);
  for (const s of [-1, 1]) {
    // Where it meets the land: a hill with firs on it.
    const c = s * (ARCH * 5.5 + 17);
    crown(crossing, dusk, [c, WATER - 1, -1], [25, 21, 11], 3 + s, 26);
    const fir = conifer(needle, bark, 9, 4);
    for (const [material, { flat, round }] of fir.parts)
      for (let i = 0; i < 16; i++) {
        const [x, z] = [c + r(-19, 19), r(-4, 7)];
        const y = WATER - 1 + 20 * Math.sqrt(Math.max(0, 1 - ((x - c) / 25) ** 2 - (z / 11) ** 2));
        const at = { at: [x, y - 1, z] as V3, yaw: r(0, 6) };
        crossing.flat(material).append(flat, at);
        crossing.round(material).append(round, at);
      }
  }
  go.add(crossing, [[OVER.home, 0, OVER.z, 0, 1]], OVER.speed, OVER.span);
  const far = kit.mover(other(p), 1, false);

  // The other shore: hills, a village at the water, its lights in the lake.
  const shore = new Model();
  const slope = stuff.plain({ baseColor: [0.03, 0.045, 0.048], roughness: 0.95 });
  const [sx, sz] = [40, 12];
  shore.round(slope).grid(
    Array.from({ length: sx + 1 }, (_, i) =>
      Array.from({ length: sz + 1 }, (__, k): V3 => {
        const [x, z] = [-LONG / 2 + (LONG * i) / sx, FAR - 68 + (72 * k) / sz];
        return [x, slopeAt(x, z), z];
      }),
    ),
  );
  const slow = 1.6;
  const around = LONG * 3;
  const tiles = [0, 1, 2].map((i) => i * LONG);
  go.add(
    shore,
    tiles.map((x): Spot => [x, 0, 0, 0, 1]),
    slow,
    around,
    60,
  );
  const everywhere = (list: readonly Spot[]): Spot[] =>
    tiles.flatMap((t) => list.map(([x, ...rest]): Spot => [x + t, ...rest]));
  const homes: Spot[][] = [[], [], [], []];
  const streaks: Spot[] = [];
  const town = (c: number, n: number, wide: number): void => {
    for (let i = 0; i < n; i++) {
      const row = i % 3;
      const x = c + wide * ((i + 0.5) / n - 0.5) * 2 + r(-1.5, 1.5);
      const z = FAR - 4 - row * 12 - r(0, 4);
      homes[i % 4]!.push([x, slopeAt(x, z), z, r(-0.25, 0.25), r(0.8, 1.05)]);
      if (row === 0)
        for (const d of [-2.4, 1.8])
          streaks.push([x + d + r(-1, 1), WATER + 0.05, FAR + r(8, 13), 0, 1, 1]);
    }
  };
  town(-20, 24, 46);
  town(118, 9, 18);
  homes.forEach((list, k) => go.add(house(kit, p, k + 1), everywhere(list), slow, around));
  go.add(
    church(kit, p),
    everywhere([[-14, slopeAt(-14, FAR - 22) - 0.4, FAR - 22, 0, 1.05]]),
    slow,
    around,
  );
  const streak = new Model();
  // Broken by the ripples: shorter and fainter the nearer they come.
  for (let k = 0; k < 13; k++) {
    const z = -14 + k * 3.1 + 0.02 * k * k;
    const f = 1 - k / 13;
    const half = 0.62 + 0.35 * Math.sin(k * 2.3);
    streak.flat(stuff.glow(0.95 * f + 0.05, 0.42 * f + 0.02, 0.12 * f)).face(
      [
        [-half, 0, z + 1.3],
        [half, 0, z + 1.3],
        [half * 0.8, 0, z - 1.2],
        [-half * 0.8, 0, z - 1.2],
      ],
      [0, 1, 0],
    );
  }
  go.meshes(streak.meshes(), everywhere(streaks), slow, around, true);
  const wood = conifer(dusk, bark, 21, 3);
  const firs: Spot[] = [];
  for (let i = 0; i < (lean ? 90 : 150); i++) {
    const [x, z] = [r(-LONG / 2, LONG / 2), FAR - 8 - 58 * r() ** 0.7];
    const inTown = (c: number, w: number): boolean => Math.abs(x - c) < w && z > FAR - 40;
    if (inTown(-20, 52) || inTown(118, 23)) continue;
    firs.push([x, slopeAt(x, z) - 0.5, z, r(0, 6), r(0.7, 1.25)]);
  }
  go.add(wood, everywhere(firs), slow, around);

  // Mountains, as good as standing still.
  const ridge = (
    z: number,
    tall: number,
    seed: number,
    material: MaterialId,
    foot: number,
  ): void => {
    const m = new Model();
    const step = 7;
    const rows: V3[][] = [];
    for (let x = -560; x <= 840; x += step) {
      const peak =
        tall *
        (0.55 +
          0.42 * hills(x / 92, 0, seed) +
          0.2 * hills(x / 34, 0, seed + 1) +
          0.08 * hills(x / 12, 0, seed + 2));
      rows.push([
        [x, peak, z],
        [x, foot + (peak - foot) * 0.55 + 3 * hills(x / 22, 3, seed), z + 26],
        [x, foot, z + 60],
      ]);
    }
    m.round(material).grid(rows);
    kit.place(m, false, 60);
  };
  ridge(-330, 34, 5, stuff.plain({ baseColor: [0.035, 0.05, 0.06], roughness: 1 }), -10);
  ridge(-460, 62, 11, stuff.plain({ baseColor: [0.12, 0.15, 0.2], roughness: 1 }), -10);

  // Mist over the water and between the hills, in which the moonlight hangs: each range stands out against the next.
  const veil = (z: number, [y0, y1]: P2, [cr, cg, cb]: V3): void => {
    const m = new Model();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const f = Math.sin(((i + 0.5) / n) * Math.PI) ** 1.5;
      const air = stuff.plain({
        baseColor: [0, 0, 0],
        roughness: 1,
        opacity: 0.02,
        emissive: [cr * f, cg * f, cb * f],
      });
      const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      m.flat(air).face(
        [
          [-700, a, z],
          [980, a, z],
          [980, b, z],
          [-700, b, z],
        ],
        [0, 0, 1],
      );
    }
    kit.place(m, false);
  };
  veil(-176, [WATER + 0.1, 9], [0.022, 0.034, 0.058]);
  veil(-296, [-8, 26], [0.026, 0.038, 0.062]);
  veil(-440, [-6, 46], [0.024, 0.034, 0.056]);

  // The way of the moon over the water: small mirrors that blink.
  const glint = new Model();
  glint.flat(stuff.glow(2.3, 2.7, 3.3)).face(
    [
      [-0.5, 0, 0],
      [0, 0, 0.5],
      [0.5, 0, 0],
      [0, 0, -0.5],
    ],
    [0, 1, 0],
  );
  const count = lean ? 260 : 520;
  const glints = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  for (const [material, data] of glint.meshes())
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms: glints,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });
  const seeds = Float32Array.from({ length: count * 4 }, () => r());
  const { position } = engine.camera;

  const lamps = new Float32Array(POSTS.count);
  const there = { x: 0, y: 5.1, z: OVER.z, seen: false };
  return {
    lamps,
    other: there,
    update(time, cx) {
      go.update(time, cx);
      for (let i = 0; i < POSTS.count; i++)
        lamps[i] = passing(i * POSTS.apart, SPEED, POSTS.apart * POSTS.count, time, cx) + 0.9;
      // It runs ahead of its bridge, from hill to hill.
      const bridge = passing(OVER.home, OVER.speed, OVER.span, time, cx);
      const s = ((time * 7 + 118) % 260) - 130;
      there.x = bridge + s;
      there.seen = s > -92 && s < 148;
      if (there.seen) kit.put(far, there.x, there.y, there.z);
      else kit.hide(far);
      for (let i = 0; i < count; i++) {
        const o = i * 4;
        const [a, b, c, d] = [seeds[o]!, seeds[o + 1]!, seeds[o + 2]!, seeds[o + 3]!];
        const z = SHORE - 6 - (SHORE - 6 - FAR - 4) * a;
        const away = position[2]! - z;
        const wide = 5 + 0.07 * away * (0.35 + 0.65 * (1 - a));
        // Most of them in the middle.
        const side = (b * 2 - 1) * (0.3 + 0.7 * c) * wide;
        const x = position[0]! + (MOON[0] / -MOON[2]) * away + side;
        const shine = Math.sin(time * (0.9 + 1.7 * d) + i * 2.4);
        const size = shine <= 0 ? 0 : shine * shine * (1 - 0.6 * (side / wide) ** 2);
        const m = i * 16;
        matrices[m] = size * (1.6 + 4.6 * c);
        matrices[m + 5] = size;
        matrices[m + 10] = size * (0.9 + 1.5 * d);
        matrices[m + 12] = x;
        matrices[m + 13] = WATER + 0.06;
        matrices[m + 14] = z;
        matrices[m + 15] = 1;
      }
      glints.write(matrices);
    },
  };
}
