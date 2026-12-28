/** Ships: the two that one walks on, and those that lie in the basin behind. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball, sheet } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import {
  BACK,
  FOOT,
  FRONT,
  lantern,
  type P2,
  type Palette,
  SEA,
  slab,
  slack,
  strands,
  TAU,
} from "./plan";

/** Thin lines that never flicker, however far away. */
export class Lines {
  private readonly mesh = new Mesher();
  constructor(private readonly radius: number) {}
  add(...path: V3[]): void {
    this.mesh.pipe(path, this.radius, 5);
  }
  sag(a: V3, b: V3, by: number): void {
    this.add(
      ...Array.from({ length: 9 }, (_, i): V3 => {
        const t = i / 8;
        return [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t - by * 4 * t * (1 - t),
          a[2] + (b[2] - a[2]) * t,
        ];
      }),
    );
  }
  place(kit: Kit): void {
    if (this.mesh.triangles === 0) return;
    const data: MeshData = this.mesh.build(80);
    for (let i = 0; i < data.vertices.length; i += 8) {
      data.vertices[i + 6] = this.radius;
      data.vertices[i + 7] = 0;
    }
    const tar = kit.stuff.plain({ baseColor: [0.02, 0.018, 0.017], roughness: 0.8, lines: true });
    kit.raw(tar, data, false);
  }
}

/** A window of a ship: a ring of brass around light. */
export function porthole(m: Model, p: Palette, [x, y, z]: V3, r: number, lit: MaterialId): void {
  const ring = (q: number, d: number): V3[] =>
    Array.from({ length: 22 }, (_, k): V3 => {
      const a = (k / 22) * TAU;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + d];
    });
  m.round(p.brass).grid(
    [ring(r * 1.36, 0), ring(r * 1.3, 0.07), ring(r, 0.07), ring(r * 0.94, 0.0)],
    true,
  );
  m.flat(lit).face(ring(r * 0.98, 0.015), [0, 0, 1]);
  m.flat(p.brass).box([x, y, z + 0.03], [r * 0.95, r * 0.05, 0.02]);
  m.flat(p.brass).box([x, y, z + 0.03], [r * 0.05, r * 0.95, 0.02]);
}

/** A ship's side with a deck on top, straight where the rules have a wall. */
export function deck(
  m: Model,
  p: Palette,
  x0: number,
  x1: number,
  top: number,
  seed: number,
): void {
  const r = dice(seed);
  const tall = top > 5;
  // How far the side stands out at a height: full at the wale, less at deck and water.
  const out = (y: number): number => {
    const t = (y - SEA) / (top - SEA);
    return FRONT - 0.42 * (2 * t - 0.9) ** 2 * (tall ? 1 : 0.5);
  };
  const wide = tall ? 0.62 : 0.5;
  const n = Math.ceil((top - FOOT) / wide);
  for (let i = 0; i < n; i++) {
    const y: P2 = [top - wide * (i + 1) + 0.012, top - wide * i - 0.012];
    const up = y[1] - SEA;
    const paint =
      i === 0 || (tall && i === 3)
        ? p.ochre
        : up < 0.75
          ? p.copper
          : tall && (i === 1 || i === 2)
            ? p.bottle
            : !tall && i < 3
              ? p.oxblood
              : p.tar;
    const front = out((y[0] + y[1]) / 2) + (i === 0 || (tall && i === 3) ? 0.12 : 0);
    for (let x = x0; x < x1 - 0.01;) {
      let to = x + r(6, 11);
      if (x1 - to < 3) to = x1;
      slab(m, paint, [x + 0.006, to - 0.006], y, [front - 0.5, front - r(0, 0.012)], 0.03);
      x = to;
    }
    for (const x of [x0 + 0.01, x1 - 0.31])
      slab(m, paint, [x, x + 0.3], y, [BACK, front - 0.5], 0.03);
  }
  slab(m, p.core, [x0 + 0.2, x1 - 0.2], [FOOT, top - 0.3], [BACK + 0.2, FRONT - 0.7]);
  slab(m, p.deck, [x0 + 0.02, x1 - 0.02], [top - 0.3, top], [BACK, FRONT - 0.36]);
  slab(m, p.batten, [x0, x1], [top - 0.14, top], [FRONT - 0.4, FRONT + 0.06], 0.04);
  // Portholes in the green, at the height of the lower deck.
  const row = tall ? [top - 3.3, top - 6.4] : [top - 2.1];
  row.forEach((y, k) => {
    for (let x = x0 + 2.2 + k * 1.4; x < x1 - 1.2; x += 3.1)
      porthole(m, p, [x, y, out(y) + 0.01], tall ? 0.42 : 0.33, r() < 0.72 ? p.pane : p.dimpane);
  });
  strands(
    m,
    p,
    Math.round((x1 - x0) * 5),
    (d) => [d(x0, x1), SEA + d(0, 0.35), out(SEA + 0.4) + 0.02],
    seed,
  );
  if (tall) stern(m, p, x0, top);
  // The rail stands behind the way.
  const z = BACK + 0.25;
  for (let x = x0 + 0.3; x < x1; x += 1.5)
    m.round(p.white).lathe(
      [
        [0, 0.12],
        [0.3, 0.09],
        [0.8, 0.13],
        [1.2, 0.07],
        [1.5, 0.1],
      ],
      8,
      [x, top, z],
      "y",
    );
  slab(m, p.batten, [x0, x1], [top + 1.5, top + 1.66], [z - 0.17, z + 0.17], 0.04);
}

/** Windows and carving at the end that one comes to. */
function stern(m: Model, p: Palette, x: number, top: number): void {
  for (const [a, b] of [
    [-4.4, -3.1],
    [-2.5, -1.2],
    [-0.6, 0.7],
  ] as const) {
    const y: P2 = [top - 3.3, top - 1.7];
    slab(m, p.pane, [x - 0.03, x + 0.04], y, [a, b]);
    for (const z of [a, (a + b) / 2, b])
      slab(m, p.white, [x - 0.08, x + 0.03], y, [z - 0.05, z + 0.05], 0.015);
    for (const q of [y[0], (y[0] + y[1]) / 2, y[1]])
      slab(m, p.white, [x - 0.08, x + 0.03], [q - 0.05, q + 0.05], [a, b], 0.015);
    slab(m, p.ochre, [x - 0.14, x + 0.03], [y[1] + 0.08, y[1] + 0.26], [a - 0.15, b + 0.15], 0.03);
    slab(m, p.ochre, [x - 0.14, x + 0.03], [y[0] - 0.26, y[0] - 0.08], [a - 0.15, b + 0.15], 0.03);
  }
}

/** A mast with what goes up to it, `at` its foot. */
export function mast(
  m: Model,
  lines: Lines,
  p: Palette,
  [x, y, z]: V3,
  tall: number,
  r: number,
  yards: readonly number[],
  wide: number,
): void {
  m.round(p.batten).lathe(
    [
      [0, r],
      [tall * 0.62, r * 0.82],
      [tall * 0.625, r * 0.6],
      [tall, r * 0.25],
      [tall, 0],
    ],
    14,
    [x, y, z],
    "y",
  );
  slab(
    m,
    p.tar,
    [x - r * 3.4, x + r * 3.4],
    [y + tall * 0.6, y + tall * 0.6 + r * 0.6],
    [z - r * 2, z + r * 2],
    0.05,
  );
  yards.forEach((t, i) => {
    const half = wide * (1 - i * 0.2);
    const h = y + tall * t;
    limb(
      m.round(p.pile),
      [
        [x - half, h, z + r * 1.6],
        [x, h, z + r * 1.6],
        [x + half, h, z + r * 1.6],
      ],
      [r * 0.28, r * 0.5, r * 0.28],
      8,
    );
    // The sail, rolled up on it and tied.
    ball(
      m.round(p.sail),
      [x, h + r * 0.75, z + r * 1.7],
      [half * 0.9, r * 0.85, r * 0.8],
      26,
      0.8,
      ([a, b, c]) => {
        const k = 1 + 0.16 * Math.sin((a / half) * 26) ** 3;
        return [a, b * k, c * k];
      },
    );
    for (const s of [-1, 1]) lines.add([x + s * half, h, z + r * 1.6], [x, h + tall * 0.12, z]);
  });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++)
      lines.add(
        [x + s * (r * 6 + k * r * 2.4), y, z + r * 2.4],
        [x + s * r * 1.5, y + tall * 0.6, z + r],
      );
    lines.add([x + s * r * 9, y, z + r * 3], [x, y + tall * 0.97, z]);
  }
}

export interface Moored {
  x: number;
  z: number;
  /** Length. */
  long: number;
  kind: "ship" | "schooner" | "steamer";
  hull: "tar" | "bottle" | "oxblood" | "blue";
}

/** Little lamps along a rope, as on a feast day. */
function garland(
  m: Model,
  p: Palette,
  lines: Lines,
  a: V3,
  b: V3,
  sag: number,
  every: number,
  r: number,
): void {
  lines.sag(a, b, sag);
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    ball(
      m.round(p.spark),
      [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - r,
        a[2] + (b[2] - a[2]) * t,
      ],
      [r, r * 1.2, r],
      7,
    );
  }
}

/** Seen from its side, the bow to the right. Only the side towards us is there. */
export function vessel(kit: Kit, p: Palette, ship: Moored, seed: number): void {
  const { x, z, long, kind, hull } = ship;
  const m = new Model();
  const lines = new Lines(0.055);
  const steam = kind === "steamer";
  const [deckAt, beam] = [steam ? long * 0.13 : long * 0.1, long * 0.09];
  const sheer = (u: number): number =>
    SEA + deckAt + long * (steam ? 0.02 : 0.05) * (2 * u - 0.85) ** 2;
  const breadth = (u: number): number =>
    beam * Math.max(0, 1 - Math.abs(2 * u - 0.92) ** 3.2) ** 0.6 + 0.02;
  const at = (u: number, v: number, off = 0): V3 => {
    const y = SEA - 1.5 + (sheer(u) - SEA + 1.5) * v;
    const rake = (u - 0.5) * (1 + 0.13 * v * (u > 0.5 ? 1 : 0.4));
    return [x + rake * long, y, z + breadth(u) * (0.72 + 0.28 * Math.sin(v * 1.9)) + off];
  };
  const band = (material: MaterialId, v0: number, v1: number, off = 0): void =>
    sheet(m.round(material), 40, 5, (u, v) => at(u, v0 + (v1 - v0) * v, off));
  band(p.copper, 0, 0.3);
  band(p[hull], 0.3, 0.86);
  band(steam ? p.oxblood : p.white, 0.72, 0.77, 0.03);
  band(p.ochre, 0.86, 1);
  // Its deck, and light behind the windows in the side.
  sheet(m.round(p.deck), 24, 1, (u, v) => {
    const q = at(u, 0.98);
    return [q[0], q[1], q[2] - (1 - v) * 0.02 - v * breadth(u) * 1.9];
  });
  const r = dice(seed);
  const holes = Math.round(long / 2.6);
  for (let i = 1; i < holes; i++) {
    const u = 0.1 + (0.76 * i) / holes;
    const q = at(u, 0.6);
    porthole(m, p, [q[0], q[1], q[2] + 0.04], long * 0.0085, r() < 0.68 ? p.pane : p.black);
  }
  const top = (u: number): V3 => {
    const q = at(u, 1);
    return [q[0], q[1], z];
  };
  if (steam) {
    const house = (a: number, b: number, floor: number, h: number, deep: number): void => {
      const [l, f] = [top(a)[0], top(b)[0]];
      const y = SEA + deckAt + floor;
      slab(m, p.white, [l, f], [y, y + h], [z - deep, z + deep], 0.06);
      slab(
        m,
        p.batten,
        [l - 0.5, f + 0.5],
        [y + h, y + h + 0.22],
        [z - deep - 0.5, z + deep + 0.5],
        0.05,
      );
      const k = Math.round((f - l) / 1.9);
      for (let i = 0; i < k; i++) {
        const c = l + ((f - l) * (i + 0.5)) / k;
        slab(
          m,
          r() < 0.8 ? p.pane : p.dimpane,
          [c - 0.42, c + 0.42],
          [y + h * 0.42, y + h * 0.78],
          [z + deep, z + deep + 0.05],
        );
        slab(
          m,
          p.tar,
          [c - 0.04, c + 0.04],
          [y + h * 0.42, y + h * 0.78],
          [z + deep, z + deep + 0.08],
        );
      }
    };
    house(0.2, 0.74, 0, 2.7, beam * 0.7);
    house(0.3, 0.64, 2.9, 2.5, beam * 0.6);
    house(0.54, 0.63, 5.6, 2.2, beam * 0.5);
    const [fx, fy] = [top(0.42)[0], SEA + deckAt + 5.4];
    for (const [a, b, c] of [
      [0, 7, p.oxblood],
      [7, 8.4, p.white],
      [8.4, 10, p.tar],
    ] as const)
      m.round(c).lathe(
        [
          [a, 1.35],
          [b, 1.35],
        ],
        22,
        [fx, fy, z],
        "y",
      );
    m.round(p.black).lathe(
      [
        [10, 1.35],
        [10.1, 1.25],
        [9.6, 1.2],
        [9.6, 0],
      ],
      22,
      [fx, fy, z],
      "y",
    );
    for (const u of [0.14, 0.82]) {
      const f = top(u);
      mast(m, lines, p, f, long * 0.4, long * 0.006, [], 0);
      garland(m, p, lines, [f[0], f[1] + long * 0.38, z], [fx, fy + 10, z], 0.6, 2.6, 0.17);
    }
    const [bow, stem] = [top(1), top(0)];
    garland(m, p, lines, [top(0.82)[0], top(0.82)[1] + long * 0.38, z], bow, 0.8, 2.6, 0.17);
    garland(m, p, lines, [top(0.14)[0], top(0.14)[1] + long * 0.38, z], stem, 0.8, 2.6, 0.17);
  } else {
    const three = kind === "ship";
    const feet = three ? [0.2, 0.47, 0.75] : [0.33, 0.68];
    const heads: V3[] = [];
    feet.forEach((u, i) => {
      const f = top(u);
      const tall = long * (three ? [0.62, 0.74, 0.68][i]! : [0.72, 0.64][i]!);
      mast(
        m,
        lines,
        p,
        f,
        tall,
        long * 0.0095,
        three ? [0.36, 0.56, 0.74] : i ? [0.56] : [],
        long * 0.15,
      );
      heads.push([f[0], f[1] + tall, z]);
      if (three) return;
      // A gaff sail, furled along its boom.
      const b = long * 0.24;
      limb(
        m.round(p.pile),
        [
          [f[0], f[1] + long * 0.075, z + 0.3],
          [f[0] - b, f[1] + long * 0.085, z + 0.3],
        ],
        () => long * 0.004,
        8,
      );
      ball(
        m.round(i ? p.oxblood : p.canvas),
        [f[0] - b * 0.5, f[1] + long * 0.092, z + 0.35],
        [b * 0.46, long * 0.012, long * 0.011],
        24,
        0.8,
        ([a, c, d]) => {
          const k = 1 + 0.14 * Math.sin(a * 5);
          return [a, c * k, d * k];
        },
      );
    });
    // The bowsprit and what is stretched to it.
    const bow = top(0.97);
    const tip: V3 = [bow[0] + long * 0.17, bow[1] + long * 0.06, z];
    limb(m.round(p.batten), [bow, tip], [long * 0.0075, long * 0.004], 10);
    for (const t of [0.55, 1])
      lines.add(
        [bow[0] + (tip[0] - bow[0]) * t, bow[1] + (tip[1] - bow[1]) * t, z],
        [heads.at(-1)![0], heads.at(-1)![1] - (1 - t) * long * 0.24, z],
      );
    garland(m, p, lines, heads.at(-1)!, tip, 1.2, 2.7, 0.17);
    garland(m, p, lines, heads[0]!, top(0.02), 1, 2.7, 0.17);
    for (let i = 0; i + 1 < heads.length; i++)
      garland(m, p, lines, heads[i]!, heads[i + 1]!, 2.4, 2.7, 0.17);
    // The master's cabin with its lamp.
    const c = top(0.1);
    slab(
      m,
      p.batten,
      [c[0] - long * 0.03, c[0] + long * 0.07],
      [c[1] - 0.8, c[1] + 1.9],
      [z - 1.5, z + 1.5],
      0.08,
    );
    for (const d of [0.01, 0.04])
      slab(
        m,
        p.pane,
        [c[0] + long * (d - 0.012), c[0] + long * (d + 0.004)],
        [c[1] + 0.6, c[1] + 1.4],
        [z + 1.5, z + 1.56],
      );
  }
  lantern(m, p, [top(0.01)[0], top(0.01)[1] + 3, z + 0.6], 1.6);
  // Moored: hawsers down to buoys out of sight.
  const [a, b] = [top(0.98), top(0.03)];
  lines.sag([a[0], a[1] - 1, a[2]], [a[0] + 9, SEA - 0.4, z + 3], 0.8);
  lines.sag([b[0], b[1] - 1, b[2]], [b[0] - 9, SEA - 0.4, z + 3], 0.8);
  kit.place(m, false);
  lines.place(kit);
}

/** What rises over the last deck, where the kettle comes home: a mast, its shrouds, sails tied up. */
export function rigging(m: Model, lines: Lines, p: Palette, x: number, y: number): void {
  const z = BACK + 1.35;
  mast(m, lines, p, [x, y, z], 46, 0.55, [0.3, 0.52], 11);
  // A boom with its sail over the galley.
  limb(
    m.round(p.pile),
    [
      [x, y + 6.6, z + 0.2],
      [x - 13, y + 7.4, z + 0.2],
    ],
    () => 0.2,
    12,
  );
  ball(m.round(p.sail), [x - 6.6, y + 7.6, z + 0.25], [6, 0.52, 0.5], 30, 0.8, ([a, b, c]) => {
    const k = 1 + 0.13 * Math.sin(a * 4.4) + 0.05 * Math.sin(a * 11);
    return [a, b * k + a * -0.062, c * k];
  });
  for (let i = 0; i < 7; i++) {
    const q = x - 1.4 - i * 1.75;
    const h = y + 7.6 - (q - x + 6.6) * 0.062;
    limb(
      m.round(p.rope),
      Array.from({ length: 13 }, (_, k): V3 => {
        const a = (k / 12) * TAU;
        return [q, h + Math.cos(a) * 0.56, z + 0.25 + Math.sin(a) * 0.55];
      }),
      () => 0.04,
      5,
    );
  }
  // Belaying pins and coils around the foot.
  slab(m, p.slat, [x - 1.1, x + 1.1], [y + 1.15, y + 1.34], [z + 0.62, z + 0.92], 0.04);
  for (const s of [-1, 1])
    slab(
      m,
      p.slat,
      [x + s * 0.95 - 0.09, x + s * 0.95 + 0.09],
      [y, y + 1.2],
      [z + 0.66, z + 0.88],
      0.03,
    );
  for (let k = 0; k < 5; k++) {
    const q = x - 0.72 + k * 0.36;
    ball(m.round(p.brass), [q, y + 1.42, z + 0.77], [0.055, 0.14, 0.055], 8);
    slack(
      m,
      p.rope,
      [q - 0.05, y + 1.1, z + 0.98],
      [q + 0.05, y + 1.1, z + 0.98],
      0.5 + 0.12 * (k % 2),
      0.045,
    );
  }
}
