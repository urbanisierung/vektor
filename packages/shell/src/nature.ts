/**
 * Meshes of nature and life that games share as crowd shapes: trees, a bird, a sailing boat, a wake, and what
 * they are made with. Metres, x forward, y up, z right, the origin on the ground or the water under the middle.
 */
import type { CrowdShape } from "@vektor/engine";
import { Mesher, type V3 } from "./mesh";

/** `CROWD_VERTEX_FLOATS` of the engine: position, normal, colour, look. */
const FLOATS = 8;

export interface Paint {
  colour: number;
  look: number;
}

/** sRGB 0xrrggbb; `tint` is the share of the thing's paint. */
export function paint(rgb: number, rough: number, metal = 0, glow = 0, tint = 0): Paint {
  const r = (rgb >> 16) & 255;
  const g = (rgb >> 8) & 255;
  const b = rgb & 255;
  return {
    colour: (r | (g << 8) | (b << 16) | (tint << 24)) >>> 0,
    look: (rough | (metal << 8) | (glow << 16)) >>> 0,
  };
}

export const body = paint(0xffffff, 90, 60, 0, 255);

export const matte = paint(0xffffff, 190, 0, 0, 255);

export const pale = paint(0xd8d8d2, 160);

export const white = paint(0xf2f2ee, 140);

export const steel = paint(0x8b9096, 110, 180);

const bark = paint(0x3b2a1c, 240);

const leaf = paint(0xffffff, 220, 0, 0, 255);

/** Parts of one mesh, each in its own paint. */
export class Model {
  private readonly points: number[] = [];
  private readonly paints: Paint[] = [];
  private readonly indices: number[] = [];

  /** `outward` replaces the normals by ones pointing away from the point it gives. */
  part(p: Paint, make: (m: Mesher) => void, crease = 30, outward?: (at: V3) => V3): this {
    const mesher = new Mesher();
    make(mesher);
    const { vertices, indices } = mesher.build(crease);
    const base = this.paints.length;
    for (let o = 0; o < vertices.length; o += 8) {
      const [x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0] = vertices.subarray(o, o + 6);
      let n: V3 = [nx, ny, nz];
      if (outward) {
        const c = outward([x, y, z]);
        const d: V3 = [x - c[0], y - c[1], z - c[2]];
        const l = Math.hypot(...d);
        if (l > 1e-4) n = [d[0] / l, d[1] / l, d[2] / l];
      }
      this.points.push(x, y, z, ...n);
      this.paints.push(p);
    }
    for (const i of indices) this.indices.push(base + i);
    return this;
  }

  shape(capacity: number, castsShadow = true, form?: CrowdShape["form"]): CrowdShape {
    const vertices = new Float32Array(this.paints.length * FLOATS);
    const bits = new Uint32Array(vertices.buffer);
    this.paints.forEach((p, v) => {
      vertices.set(this.points.slice(v * 6, v * 6 + 6), v * FLOATS);
      bits[v * FLOATS + 6] = p.colour;
      bits[v * FLOATS + 7] = p.look;
    });
    const made = { vertices, indices: new Uint32Array(this.indices), capacity, castsShadow };
    return form ? { ...made, form } : made;
  }
}

export type XY = readonly [number, number];

/** A side view pushed across the width. */
export const side = (m: Mesher, outline: readonly XY[], half: number, x = 0, z = 0): void =>
  m.prism(outline, [x, 0, z], [1, 0, 0], [0, 1, 0], half);

/** A plan view (x, z) from `low` to `high`, without a bottom: nobody sees it. */
export function plan(m: Mesher, outline: readonly XY[], low: number, high: number): void {
  m.face(
    outline.map(([x, z]): V3 => [x, high, z]),
    [0, 1, 0],
  );
  const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  outline.forEach(([x, z], i) => {
    const [u, w] = outline[(i + 1) % outline.length] as XY;
    let [ox, oz] = [w - z, x - u];
    if (ox * ((x + u) / 2 - cx) + oz * ((z + w) / 2 - cz) < 0) [ox, oz] = [-ox, -oz];
    m.face(
      [
        [x, low, z],
        [u, low, w],
        [u, high, w],
        [x, high, z],
      ],
      [ox, 0, oz],
    );
  });
}

/** A box on its base: top and four sides, between x0..x1 below and u0..u1 above. */
export function block(
  m: Mesher,
  [x0, x1]: XY,
  [y0, y1]: XY,
  half: number,
  [u0, u1]: XY = [x0, x1],
  top = half,
  z = 0,
): void {
  const low: V3[] = [
    [x0, y0, z - half],
    [x1, y0, z - half],
    [x1, y0, z + half],
    [x0, y0, z + half],
  ];
  const high: V3[] = [
    [u0, y1, z - top],
    [u1, y1, z - top],
    [u1, y1, z + top],
    [u0, y1, z + top],
  ];
  const out: V3[] = [
    [0, 0, -1],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
  ];
  m.face(high, [0, 1, 0]);
  out.forEach((way, i) => {
    const j = (i + 1) % 4;
    m.face([low[i] as V3, low[j] as V3, high[j] as V3, high[i] as V3], way);
  });
}

/** 0..1, the same every time. */
export const jitter = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** An irregular twenty sided lump. */
export function lump(m: Mesher, at: V3, radius: V3, seed: number): void {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: V3[] = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];
  const faces =
    "0,11,5 0,5,1 0,1,7 0,7,10 0,10,11 1,5,9 5,11,4 11,10,2 10,7,6 7,1,8 3,9,4 3,4,2 3,2,6 3,6,8 3,8,9 4,9,5 2,4,11 6,2,10 8,6,7 9,8,1";
  const p = raw.map((v, i): V3 => {
    const k = (0.84 + 0.3 * jitter(seed * 13 + i)) / Math.hypot(...v);
    return [
      at[0] + v[0] * k * radius[0],
      at[1] + v[1] * k * radius[1],
      at[2] + v[2] * k * radius[2],
    ];
  });
  for (const f of faces.split(" ")) {
    const [a, b, c] = f.split(",").map((i) => p[Number(i)] as V3);
    m.tri(a!, b!, c!);
  }
}

/** Scales and moves what a mesher made so that its outline is exactly the box asked for. */
export function fit(make: (m: Mesher) => void, min: V3, max: V3): (m: Mesher) => void {
  return (m) => {
    const draft = new Mesher();
    make(draft);
    const { vertices, indices } = draft.build();
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let o = 0; o < vertices.length; o += 8) {
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a]!, vertices[o + a]!);
        hi[a] = Math.max(hi[a]!, vertices[o + a]!);
      }
    }
    const put = (i: number): V3 =>
      [0, 1, 2].map(
        (a) =>
          min[a]! + ((vertices[i * 8 + a]! - lo[a]!) / (hi[a]! - lo[a]!)) * (max[a]! - min[a]!),
      ) as unknown as V3;
    for (let t = 0; t < indices.length; t += 3) {
      m.tri(put(indices[t]!), put(indices[t + 1]!), put(indices[t + 2]!));
    }
  };
}

const CROWN: V3 = [0, 5.6, 0];

const fromCrown = (): V3 => CROWN;

const CROWN_MIN: V3 = [-3.5, 2.2, -3.5];

const CROWN_MAX: V3 = [3.5, 9, 3.5];

const trunkRing = (y: number, r: number): V3[] =>
  Array.from({ length: 6 }, (_, k): V3 => {
    const a = (-k / 6) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

export function treeNear(): CrowdShape {
  return new Model()
    .part(bark, (m) => m.grid([trunkRing(0, 0.36), trunkRing(3.4, 0.2)], true))
    .part(
      leaf,
      fit(
        (m) => {
          lump(m, CROWN, [2.3, 2.3, 2.3], 0);
          lump(m, [0.2, 7.7, -0.2], [1.8, 1.4, 1.8], 1);
          for (let i = 0; i < 12; i++) {
            const a = i * 2.4;
            const h = ((i + 0.5) / 12) * 2 - 1;
            const r = Math.sqrt(1 - h * h) * (1.9 + 0.5 * jitter(i));
            const size = 1.15 + 0.45 * jitter(i + 40);
            const at: V3 = [Math.cos(a) * r, CROWN[1] + h * 2.3, Math.sin(a) * r];
            lump(m, at, [size, size * 0.85, size], i + 2);
          }
        },
        CROWN_MIN,
        CROWN_MAX,
      ),
      0,
      fromCrown,
    )
    .shape(1500, true, "leaf");
}

export function treeMid(): CrowdShape {
  return new Model()
    .part(
      leaf,
      fit(
        (m) => {
          lump(m, [-0.9, 4.9, -0.7], [2.7, 2.6, 2.7], 3);
          lump(m, [1.1, 5.2, 0.9], [2.5, 2.4, 2.5], 7);
          lump(m, [0, 7, -0.1], [2.4, 2, 2.4], 9);
        },
        CROWN_MIN,
        CROWN_MAX,
      ),
      0,
      fromCrown,
    )
    .shape(12000, true, "leaf");
}

export function treeFar(): CrowdShape {
  return new Model()
    .part(
      leaf,
      fit(
        (m) => {
          const ring = Array.from({ length: 6 }, (_, k): V3 => {
            const a = (k / 6) * Math.PI * 2;
            return [Math.cos(a) * 3.6, 5.3 + (k % 2) * 0.6, Math.sin(a) * 3.6];
          });
          ring.forEach((p, i) => {
            const q = ring[(i + 1) % 6] as V3;
            const way: V3 = [p[0] + q[0], 0, p[2] + q[2]];
            m.face([p, q, [0, 9, 0]], [way[0], 1, way[2]]);
            m.face([p, q, [0, 2.2, 0]], [way[0], -1, way[2]]);
          });
        },
        CROWN_MIN,
        CROWN_MAX,
      ),
      0,
      fromCrown,
    )
    .shape(70000, false, "leaf");
}

export function conifer(): CrowdShape {
  const skirts: readonly (readonly [number, number, number])[] = [
    [1.6, 2.6, 6],
    [4.1, 2.05, 8.6],
    [6.6, 1.45, 11],
  ];
  return new Model()
    .part(bark, (m) => block(m, [-0.2, 0.2], [0, 2], 0.2, [-0.12, 0.12], 0.12))
    .part(
      leaf,
      (m) => {
        skirts.forEach(([low, radius, tip], tier) => {
          const ring = Array.from({ length: 8 }, (_, k): V3 => {
            const a = ((k + tier * 0.5) / 8) * Math.PI * 2;
            const r = radius * (k % 2 ? 0.82 : 1);
            return [Math.cos(a) * r, low + (k % 2) * 0.35, Math.sin(a) * r];
          });
          ring.forEach((p, i) => {
            const q = ring[(i + 1) % 8] as V3;
            m.face([p, q, [0, tip, 0]], [p[0] + q[0], 1, p[2] + q[2]]);
            if (tier === 0) m.face([p, q, [0, low + 0.6, 0]], [0, -1, 0]);
          });
        });
      },
      0,
      ([, y]) => [0, y - 0.9, 0],
    )
    .shape(6000, true, "leaf");
}

export function sail(): CrowdShape {
  const cloth = paint(0xf4f1e6, 210);
  return new Model()
    .part(body, (m) =>
      plan(
        m,
        [
          [7, 0],
          [2, 2],
          [-7, 1.4],
          [-7, -1.4],
          [2, -2],
        ],
        0,
        1.1,
      ),
    )
    .part(pale, (m) => block(m, [-3.5, 1], [1.1, 1.8], 1, [-3.2, 0.3], 0.7))
    .part(steel, (m) => block(m, [0.9, 1.15], [1.1, 17], 0.12))
    .part(
      cloth,
      (m) => {
        for (const way of [-1, 1]) {
          const z = way * 0.03;
          m.face(
            [
              [0.85, 2.6, z],
              [-5.8, 2.6, z],
              [0.85, 16.6, z],
            ],
            [0, 0, way],
          );
          m.face(
            [
              [6.8, 1.4, z],
              [1.8, 2, z],
              [1.2, 14, z],
            ],
            [0, 0, way],
          );
        }
      },
      0,
    )
    .shape(128);
}

export const twoSided = (m: Mesher, a: V3, b: V3, c: V3): void => {
  m.tri(a, b, c);
  m.tri(a, c, b);
};

export function bird(): CrowdShape {
  return new Model()
    .part(
      matte,
      (m) => {
        for (const z of [-1, 1]) {
          twoSided(m, [0.1, 0, 0], [-0.17, 0.07, z * 0.45], [-0.07, 0, 0]);
        }
      },
      0,
    )
    .part(
      white,
      (m) => {
        twoSided(m, [0.22, 0, 0], [-0.04, 0.005, 0.04], [-0.04, 0.005, -0.04]);
        twoSided(m, [-0.23, 0, 0.05], [-0.04, 0.005, 0], [-0.23, 0, -0.05]);
      },
      0,
    )
    .shape(1500, false);
}

export function wake(): CrowdShape {
  const y = 0.15;
  /** A strip along -x between two edges given as z at the share of the length. */
  const strip = (m: Mesher, near: (t: number) => number, far: (t: number) => number): void => {
    for (let i = 0; i < 6; i++) {
      const [s, t] = [i / 6, (i + 1) / 6];
      m.face(
        [
          [-140 * s, y, near(s)],
          [-140 * t, y, near(t)],
          [-140 * t, y, far(t)],
          [-140 * s, y, far(s)],
        ],
        [0, 1, 0],
      );
    }
  };
  return new Model()
    .part(
      paint(0xffffff, 200),
      (m) => {
        for (const way of [-1, 1]) {
          strip(
            m,
            (t) => way * (2 + 30 * t),
            (t) => way * (4.5 + 37 * t),
          );
        }
        strip(
          m,
          (t) => -(2 + 6 * t),
          (t) => 2 + 6 * t,
        );
      },
      0,
    )
    .shape(160, false, "foam");
}
