/** What is built on plates, and the few things that are always there. The front looks to -z, from where one comes. */
import type { MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { BuildingId } from "../core/goods";
import { cushion } from "./carapace";
import { blade } from "./crops";
import { cottage, door, lantern, roof, roundWindow } from "./homes";
import { joined, type Kit, Model, moved } from "./kit";
import { dice } from "./noise";
import { ball } from "./tortoise";

/** A round of the trough. */
const rim = (r: number, y: number): V3[] => Array.from({ length: 20 }, (_, i) => { const q = (i / 20) * 6.283; return [Math.sin(q) * r * 1.9, y, Math.cos(q) * r * 0.72]; }); // prettier-ignore
export function stone(kit: Kit, m: Model, at: V3, r: number, flat = 0.6, hex = 0xa89f90): void {
  const roll = dice(Math.round(at[0] * 91 + at[2] * 37));
  const k = [1, 2, 3, 4].map(() => roll(0.85, 1.15));
  m.round(kit.of("limestone", hex)).lathe([[-0.1, 0.75 * k[0]! * r], [0.25 * flat * r, 1.02 * k[1]! * r], [0.75 * flat * r, 0.82 * k[2]! * r], [flat * r, 0.42 * r], [flat * r * 1.02, 0.01]], 8, at, "y"); // prettier-ignore
}
const barrel = (kit: Kit, m: Model, at: V3, r: number, h: number, full: number | null): void => {
  m.round(kit.of("planks", 0x9a7248)).lathe([[0, r * 0.86], [h * 0.5, r], [h, r * 0.88], [h, r * 0.78], [h * 0.75, r * 0.8]], 20, at, "y"); // prettier-ignore
  for (const y of [0.16, 0.8]) m.round(kit.plain(0x4a443c, 0.45)).lathe([[h * y - 0.04, r * 0.96], [h * y, r * 0.99], [h * y + 0.05, r * 0.96]], 20, at, "y"); // prettier-ignore
  if (full !== null) m.round(kit.plain(full, full === 0x2c6f86 ? 0.04 : 1)).lathe([[h * 0.86, r * 0.82], [h * 0.861, 0.01]], 18, at, "y"); // prettier-ignore
};
export interface Greens {
  bush: MeshData;
  tree: { wood: MeshData; leaves: MeshData };
  fern: MeshData;
}

export function hearthModel(kit: Kit): Model {
  const m = new Model();
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283; stone(kit, m, [Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], 0.2, 0.95, i % 3 ? 0x8f877a : 0xb0a694); } // prettier-ignore
  for (let i = 0; i < 5; i++) { const a = i * 1.26; m.round(kit.of("wood", 0x3c2a1e)).pipe([[Math.sin(a) * 0.5, 0.08, Math.cos(a) * 0.5], [Math.sin(a + 3) * 0.12, 0.34, Math.cos(a + 3) * 0.12]], 0.065, 6); } // prettier-ignore
  for (let i = 0; i < 9; i++) ball(m.round(kit.glow(i % 2 ? 0xff5a18 : 0xff9a30, 5)), [Math.sin(i * 2.4) * 0.05 * i, 0.09, Math.cos(i * 2.4) * 0.05 * i], 0.085, [1, 0.7, 1], 7); // prettier-ignore
  const iron = kit.plain(0x2b2826, 0.5);
  for (const a of [0.4, 2.5, 4.6]) m.round(kit.of("wood", 0x5b4128)).pipe([[Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85], [0, 1.75, 0]], 0.035, 6); // prettier-ignore
  m.round(iron).pipe(
    [
      [0, 1.7, 0],
      [0, 1.02, 0],
    ],
    0.012,
    5,
  );
  m.round(iron).lathe([[0.45, 0.05], [0.47, 0.24], [0.62, 0.34], [0.84, 0.31], [0.9, 0.34], [0.92, 0.3]], 16, [0, 0, 0], "y"); // prettier-ignore
  m.round(kit.of("leaf", 0xb5602a, { roughness: 0.4 })).lathe([[0.86, 0.3], [0.865, 0.01]], 14, [0, 0, 0], "y"); // prettier-ignore
  m.round(iron).pipe(
    [
      [-0.33, 0.88, 0],
      [-0.2, 1.05, 0],
      [0.2, 1.05, 0],
      [0.33, 0.88, 0],
    ],
    0.014,
    5,
  );
  for (const [a, r] of [
    [0.7, 2.1],
    [2.5, 2],
    [3.6, 2.05],
    [5.6, 2.1],
  ] as const) {
    // prettier-ignore
    const at: V3 = [Math.sin(a) * r, 0, Math.cos(a) * r * 0.85];
    m.round(kit.of("beechbark", 0xffffff, { baseColor: [0.75, 0.68, 0.58] })).lathe([[-0.1, 0.27], [0.34, 0.25]], 12, at, "y"); // prettier-ignore
    m.round(kit.of("wood", 0xcaa06a)).lathe(
      [
        [0.34, 0.25],
        [0.36, 0.22],
        [0.361, 0.01],
      ],
      12,
      at,
      "y",
    );
  }
  return m;
}
export function fixedModels(
  kit: Kit,
): Record<"barrel" | "plans" | "map" | "chest" | "bell" | "trough" | "crane" | "perch", Model> {
  // prettier-ignore
  const wood = kit.of("wood", 0x8a6240);
  const dark = kit.of("wood", 0x5b4128);
  const brass = kit.plain(0xc99a3a, 0.32);
  const iron = kit.plain(0x2b2826, 0.5);
  const b = new Model();
  barrel(kit, b, [0, 0, 0], 0.52, 1.05, 0x2c6f86);
  b.round(kit.plain(0xa8623a, 0.4)).pipe(
    [
      [0.55, 2.0, 0.6],
      [0.3, 1.6, 0.35],
      [0.12, 1.25, 0.12],
    ],
    0.06,
    8,
  );
  b.round(dark).pipe(
    [
      [-0.42, 1.0, 0.2],
      [-0.62, 1.4, 0.3],
    ],
    0.02,
    5,
  );

  const p = new Model();
  p.flat(kit.of("planks", 0xa67c4e)).box([0, 0.78, 0], [0.72, 0.045, 0.46], 0.02);
  for (const x of [-0.58, 0.58]) { p.round(dark).pipe([[x, 0, -0.34], [x, 0.76, 0.2]], 0.035, 6); p.round(dark).pipe([[x, 0, 0.34], [x, 0.76, -0.2]], 0.035, 6); } // prettier-ignore
  const paper = kit.of("cloth", 0xefe2bd);
  p.flat(paper).box([-0.08, 0.83, 0], [0.42, 0.006, 0.3], 0, 0.12);
  p.flat(kit.plain(0x3f6f8a, 0.9)).box([-0.1, 0.838, 0.02], [0.22, 0.004, 0.012], 0, 0.12);
  p.flat(kit.plain(0x3f6f8a, 0.9)).box([-0.12, 0.838, -0.08], [0.012, 0.004, 0.16], 0, 0.12);
  for (const [z, y] of [[-0.1, 0.88], [0.02, 0.88], [-0.04, 0.97]] as const) p.round(paper).pipe([[0.42, y, z - 0.2], [0.55, y, z + 0.22]], 0.05, 9); // prettier-ignore
  p.round(kit.of("plaster", 0x4a7fb0)).lathe([[0, 0.06], [0.13, 0.07], [0.14, 0.05]], 10, [-0.55, 0.83, -0.25], "y"); // prettier-ignore

  const a = new Model();
  for (const s of [-1, 1])
    a.round(dark).pipe(
      [
        [s * 0.95, -0.1, 0],
        [s * 0.9, 2.15, 0],
      ],
      0.07,
      7,
    );
  a.flat(kit.of("planks", 0x9a7248)).box([0, 1.35, 0], [0.9, 0.58, 0.04], 0.02);
  a.flat(paper).box([0, 1.35, -0.05], [0.8, 0.5, 0.008]);
  const ink = a.round(kit.plain(0x8a3a2a, 0.9));
  ink.pipe([[0.6, 1.0, -0.065], [0.35, 1.2, -0.065], [0.1, 1.15, -0.065], [-0.15, 1.42, -0.065], [-0.4, 1.4, -0.065], [-0.62, 1.68, -0.065]], 0.014, 5); // prettier-ignore
  a.round(kit.plain(0x3f6f8a, 0.9)).pipe([[-0.7, 1.05, -0.062], [-0.4, 1.12, -0.062], [-0.2, 1.02, -0.062], [0.1, 0.95, -0.062]], 0.02, 5); // prettier-ignore
  for (const [x, y] of [[0.35, 1.2], [-0.15, 1.42], [-0.62, 1.68]] as const) ball(a.round(kit.plain(0xb5402f, 0.5)), [x, y, -0.07], 0.035, [1, 1, 0.6], 8); // prettier-ignore
  const over = new Model();
  roof(over, kit.of("shingle", 0x4f7a6a), 0.42, 1.05, 2.1, 0.42, 0.12, 0.08);
  a.append(over, 0, 0, 0, Math.PI / 2);
  lantern(kit, a, [0.95, 1.75, -0.32]);

  const c = new Model();
  c.flat(kit.of("planks", 0x7a4a2c)).box([0, 0.36, 0], [0.62, 0.32, 0.4], 0.03);
  c.flat(kit.of("planks", 0x8a5533)).lathe(
    [
      [-0.63, 0.4],
      [0.63, 0.4],
    ],
    16,
    [0, 0.66, 0],
    "x",
  );
  for (const x of [-0.45, 0, 0.45]) { c.flat(brass).box([x, 0.38, 0], [0.05, 0.345, 0.42], 0.01); c.round(brass).lathe([[x - 0.05, 0.42], [x + 0.05, 0.42]], 16, [0, 0.66, 0], "x"); } // prettier-ignore
  c.flat(brass).box([0, 0.66, -0.43], [0.1, 0.13, 0.03], 0.02);
  c.round(kit.of("cloth", 0xb5402f)).pipe([[-0.66, 1.0, 0.1], [-0.3, 1.09, -0.05], [0.1, 1.08, 0.04], [0.66, 1.0, -0.08]], 0.035, 6); // prettier-ignore

  const g = new Model();
  g.round(dark).pipe([[0, -0.1, 0], [0.03, 1.2, 0], [0.12, 2.15, 0], [0.5, 2.42, 0], [0.85, 2.3, 0]], 0.065, 7); // prettier-ignore
  g.round(brass).lathe([[1.6, 0.3], [1.66, 0.27], [1.9, 0.17], [2.05, 0.13], [2.1, 0.01]], 18, [0.8, 0, 0], "y"); // prettier-ignore
  ball(g.round(brass), [0.8, 1.58, 0], 0.06, [1, 1, 1], 8);
  g.round(iron).pipe(
    [
      [0.8, 2.08, 0],
      [0.82, 2.32, 0],
    ],
    0.014,
    5,
  );
  g.round(kit.of("cloth", 0xb5402f)).pipe(
    [
      [0.8, 1.55, 0],
      [0.78, 1.1, 0.03],
      [0.82, 0.8, 0],
    ],
    0.014,
    5,
  );

  const t = new Model();
  t.round(kit.of("wood", 0x9a7248)).grid([rim(0.5, 0), rim(0.62, 0.3), rim(0.66, 0.55), rim(0.58, 0.56), rim(0.5, 0.36)], true); // prettier-ignore
  t.round(kit.plain(0x2c6f86, 0.04)).grid([Array.from({ length: 20 }, (_, i): V3 => { const q = (i / 20) * 6.283; return [Math.sin(q) * 1.04, 0.44, Math.cos(q) * 0.4]; }), Array.from({ length: 20 }, (): V3 => [0, 0.441, 0])], true); // prettier-ignore

  // At the edge, x points outwards.
  const r = new Model();
  r.flat(kit.of("planks", 0x9a7248)).box([0.9, 0.16, 0], [2.3, 0.07, 1.5], 0.02);
  for (const z of [-1.2, 1.2])
    r.round(dark).pipe(
      [
        [-1.2, 0.05, z],
        [3.1, 0.05, z],
      ],
      0.09,
      7,
    );
  r.round(dark).pipe(
    [
      [0.9, 0, 0],
      [0.9, 3.6, 0],
    ],
    0.12,
    9,
  );
  r.round(dark).pipe(
    [
      [-0.9, 3.0, 0],
      [0.9, 3.45, 0],
      [3.9, 4.1, 0],
    ],
    0.09,
    8,
  );
  r.round(dark).pipe(
    [
      [0.95, 1.9, 0],
      [2.5, 3.75, 0],
    ],
    0.06,
    7,
  );
  r.flat(wood).lathe([[-0.16, 0.12], [-0.16, 0.42], [-0.1, 0.42], [-0.1, 0.18], [0.1, 0.18], [0.1, 0.42], [0.16, 0.42], [0.16, 0.12]], 16, [0.9, 1.1, -0.32], "x"); // prettier-ignore
  r.round(iron).pipe(
    [
      [0.9, 1.1, -0.5],
      [0.9, 1.45, -0.52],
      [0.9, 1.45, -0.75],
    ],
    0.022,
    5,
  );
  r.round(kit.of("cloth", 0xcdb98a)).pipe(
    [
      [0.9, 1.35, -0.3],
      [0.98, 3.55, 0],
    ],
    0.018,
    5,
  );
  r.round(kit.of("cloth", 0xcdb98a)).pipe(
    [
      [0.98, 3.6, 0],
      [3.85, 4.18, 0],
    ],
    0.018,
    5,
  );
  for (const z of [-1.4, 1.4]) for (const x of [-1.1, 1.0, 3.05]) r.round(dark).pipe([[x, 0.1, z], [x, 1.05, z]], 0.05, 6); // prettier-ignore
  for (const z of [-1.4, 1.4]) r.round(kit.of("cloth", 0xcdb98a)).pipe([[-1.1, 1.0, z], [0, 0.86, z], [1.0, 1.0, z], [2, 0.86, z], [3.05, 1.0, z]], 0.02, 5); // prettier-ignore
  lantern(kit, r, [0.72, 2.6, -0.42]);
  for (const [x, z, s] of [[-0.7, 1.0, 0.3], [-0.2, 1.05, 0.24]] as const) r.flat(kit.of("planks", 0xa67c4e)).box([x, 0.23 + s, z], [s, s, s * 0.9], 0.02, 0.2); // prettier-ignore

  const e = new Model();
  e.flat(kit.of("planks", 0x9a7248)).box([1.0, 0.12, 0], [1.9, 0.06, 0.6], 0.02);
  for (const z of [-0.45, 0.45])
    e.round(dark).pipe(
      [
        [-0.7, 0.02, z],
        [2.9, 0.02, z],
      ],
      0.07,
      6,
    );
  e.round(dark).pipe(
    [
      [0.8, 0.1, 0.5],
      [0.8, 0.95, 0.5],
    ],
    0.04,
    6,
  );
  e.round(kit.of("wood", 0xc9a25e)).pipe(
    [
      [-0.3, 0.7, 0.52],
      [1.6, 1.15, 0.5],
      [3.5, 1.9, 0.48],
    ],
    0.022,
    5,
  );
  e.round(kit.of("wicker", 0xc9a25e)).lathe([[0, 0.2], [0.25, 0.27], [0.4, 0.22], [0.4, 0.18]], 12, [-0.35, 0.18, -0.35], "y"); // prettier-ignore
  return { barrel: b, plans: p, map: a, chest: c, bell: g, trough: t, crane: r, perch: e };
}
export function basketModel(kit: Kit): Model {
  const m = new Model();
  const rope = kit.of("cloth", 0xcdb98a);
  m.round(kit.of("wicker", 0xc49a58)).lathe([[-3.1, 0.02], [-3.1, 0.62], [-2.3, 0.78], [-2.24, 0.82], [-2.2, 0.74], [-3.0, 0.58], [-3.02, 0.02]], 18, [0, 0, 0], "y"); // prettier-ignore
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; m.round(rope).pipe([[0, 0, 0], [Math.sin(a) * 0.76, -2.25, Math.cos(a) * 0.76]], 0.02, 5); } // prettier-ignore
  m.round(kit.of("cloth", 0xe8ddc0)).lathe([[-2.75, 0.62], [-2.55, 0.45], [-2.4, 0.2], [-2.38, 0.01]], 12, [0, 0, 0], "y"); // prettier-ignore
  return m;
}
export function duckModel(kit: Kit): Model {
  const m = new Model();
  const white = m.round(kit.of("cloth", 0xf2ecdc));
  ball(white, [0, 0.09, 0], 0.17, [0.85, 0.72, 1.3], 12);
  blade(white, [0, 0.14, -0.16], 3.14, 0.18, 0.12, 0.8, 0.2);
  ball(m.round(kit.of("cloth", 0x2f6f5a)), [0, 0.31, 0.17], 0.085, [1, 1, 1.05], 10);
  m.round(kit.of("cloth", 0xf2ecdc)).pipe(
    [
      [0, 0.12, 0.13],
      [0, 0.26, 0.17],
    ],
    0.055,
    8,
  );
  ball(m.round(kit.plain(0xe39a2c, 0.5)), [0, 0.295, 0.27], 0.045, [0.9, 0.4, 1.4], 8);
  for (const s of [-1, 1]) ball(m.round(kit.plain(0x120e0c, 0.2)), [s * 0.065, 0.335, 0.215], 0.014, [1, 1, 1], 6); // prettier-ignore
  return m;
}

export function workModel(kit: Kit, kind: BuildingId, greens: Greens): Model {
  const m = new Model();
  const wood = kit.of("wood", 0x8a6240);
  const dark = kit.of("wood", 0x5b4128);
  const brass = kit.plain(0xc99a3a, 0.32);
  const roll = dice(kind.length * 17);
  const bark = kit.of("beechbark", 0xffffff, { baseColor: [0.6, 0.52, 0.46], tiling: 0 });
  const crown = (tint: [number, number, number]) => kit.of("twigs", 0xffffff, { baseColor: tint, cutout: 0.5, translucency: 1, tiling: 0 }); // prettier-ignore
  switch (kind) {
    case "field": {
      // A low woven fence, open towards the path.
      const w = 4.05;
      const d = 3.25;
      for (const [x, z] of [[-w, -d], [w, -d], [w, d], [-w, d]] as const) m.round(dark).pipe([[x, -0.1, z], [x, 0.52, z]], 0.06, 6); // prettier-ignore
      const run = (from: V3, to: V3): void => {
        const n = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.8);
        for (const y of [0.12, 0.24, 0.36]) {
          const line = Array.from({ length: n + 1 }, (_, i): V3 => {
            const t = i / n;
            const o = 0.045 * (i % 2 ? 1 : -1) * (y === 0.24 ? -1 : 1);
            return [from[0] + (to[0] - from[0]) * t + (from[0] === to[0] ? o : 0), y, from[2] + (to[2] - from[2]) * t + (from[2] === to[2] ? o : 0)]; // prettier-ignore
          });
          m.round(kit.of("wood", 0xa98a5c)).pipe(line, 0.032, 5);
        }
        for (let i = 1; i < n; i++) { const t = i / n; m.round(dark).pipe([[from[0] + (to[0] - from[0]) * t, -0.1, from[2] + (to[2] - from[2]) * t], [from[0] + (to[0] - from[0]) * t, 0.46, from[2] + (to[2] - from[2]) * t]], 0.03, 5); } // prettier-ignore
      };
      run([-w, 0, d], [w, 0, d]);
      run([-w, 0, -d], [-w, 0, d]);
      run([w, 0, -d], [w, 0, d]);
      run([-w, 0, -d], [-1.4, 0, -d]);
      run([1.4, 0, -d], [w, 0, -d]);
      break;
    }
    case "moss":
      for (let i = 0; i < 46; i++) { const [a, r] = [i * 2.4, 0.52 * Math.sqrt(i)]; cushion(m.round(kit.of("moss", i % 4 ? 0xffffff : 0xffffff, { baseColor: i % 4 ? [1, 1, 1] : [1.5, 1.6, 0.7] })), Math.sin(a) * r, -0.03, Math.cos(a) * r, roll(0.4, 0.85), roll(0.18, 0.5)); } // prettier-ignore
      for (const [x, z, r] of [[-1.5, 0.8, 0.85], [1.4, 1.5, 0.6], [1.9, -1, 0.42]] as const) stone(kit, m, [x, 0, z], r, 1.2); // prettier-ignore
      for (let i = 0; i < 9; i++) stone(kit, m, [Math.sin(i * 0.8) * 0.9, 0.18, -2.8 + i * 0.65], 0.3, 0.3, 0xc9bfae); // prettier-ignore
      m.add(kit.of("brush", 0xffffff, { baseColor: [1, 1.15, 0.8], cutout: 0.5, translucency: 0.7, tiling: 0 }), joined([[-2.4, 1.9], [2.6, 0.6], [0.2, 2.6], [-2.3, -1.2]].map(([x, z], i) => moved(greens.fern, x!, 0, z!, i * 2, 1)))); // prettier-ignore
      break;
    case "cistern":
      barrel(kit, m, [0, 0.35, 0], 2.15, 2.3, null);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; stone(kit, m, [Math.sin(a) * 1.9, -0.05, Math.cos(a) * 1.9], 0.42, 0.95); } // prettier-ignore
      m.round(kit.of("shingle", 0x4f7a8a)).lathe([[2.55, 2.35], [2.68, 2.4], [3.3, 1.2], [3.75, 0.25], [4.1, 0.02]], 22, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.plain(0xa8623a, 0.4)).pipe(
        [
          [0, 0.9, -2.1],
          [0, 0.95, -2.5],
          [0, 0.72, -2.58],
        ],
        0.09,
        9,
      );
      m.round(brass).lathe([[1.02, 0.03], [1.12, 0.03], [1.13, 0.16], [1.17, 0.16], [1.18, 0.01]], 10, [0, 0, -2.4], "y"); // prettier-ignore
      ball(m.round(brass), [0, 4.16, 0], 0.12, [1, 1, 1], 10);
      break;
    case "hives":
      for (const x of [-1.7, 0, 1.7]) {
        m.flat(kit.of("planks", 0x9a7248)).box([x, 0.42, 0.6], [0.55, 0.05, 0.55], 0.02);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) m.round(dark).pipe([[x + a * 0.45, 0, 0.6 + b * 0.45], [x + a * 0.4, 0.4, 0.6 + b * 0.4]], 0.04, 6); // prettier-ignore
        const rings: [number, number][] = [];
        for (let i = 0; i <= 18; i++) { const t = i / 18; rings.push([t * 0.95, 0.48 * Math.sqrt(Math.max(0, 1 - (t * 0.99) ** 3)) * (1 + 0.05 * Math.abs(Math.sin(t * 9 * Math.PI)))]); } // prettier-ignore
        m.round(kit.of("wicker", 0xe0b860)).lathe(rings, 18, [x, 0.47, 0.6], "y");
        ball(m.round(kit.plain(0x1d130c, 0.9)), [x, 0.6, 0.14], 0.1, [1, 0.8, 0.4], 9);
      }
      for (let i = 0; i < 90; i++) {
        const [a, r] = [i * 2.4, 0.36 * Math.sqrt(i)];
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
        if (Math.abs(z - 0.6) < 0.7) continue;
        const h = roll(0.2, 0.5);
        m.round(kit.of("leaf", 0x6a8f45)).pipe(
          [
            [x, 0, z],
            [x, h, z],
          ],
          0.009,
          3,
        );
        ball(m.round(kit.of("cloth", [0x8a6ac8, 0xf0b83a, 0xe8607a, 0xf4f0ea][i % 4]!)), [x, h, z], 0.06, [1, 0.7, 1], 6); // prettier-ignore
      }
      break;
    case "pond": {
      for (let i = 0; i < 19; i++) { const a = (i / 19) * 6.283; stone(kit, m, [Math.sin(a) * 2.45, -0.02, Math.cos(a) * 2.45], roll(0.3, 0.46), 0.75); } // prettier-ignore
      m.round(kit.plain(0x1f4f54, 0.03)).lathe(
        [
          [0.1, 2.4],
          [0.101, 0.01],
        ],
        28,
        [0, 0, 0],
        "y",
      );
      for (let i = 0; i < 26; i++) { const a = 0.6 + roll(-0.7, 0.7); blade(m.round(kit.of("leaf", 0x7f9a4a)), [Math.sin(a) * roll(1.6, 2.2), 0.05, Math.cos(a) * roll(1.6, 2.2)], roll(0, 6.3), roll(0.7, 1.3), 0.07, 0.98, 0.2); } // prettier-ignore
      for (const [x, z, r] of [[-1.2, 0.9, 0.34], [-0.7, 1.4, 0.26], [1.2, -0.9, 0.3], [-1.6, 0.2, 0.22]] as const) m.round(kit.of("leaf", 0x4f8a4a)).lathe([[0.115, r], [0.125, 0.01]], 12, [x, 0, z], "y"); // prettier-ignore
      ball(m.round(kit.of("cloth", 0xf8dfe8)), [-1.2, 0.18, 0.9], 0.11, [1, 0.8, 1], 9);
      const house = new Model();
      cottage(kit, { w: 0.5, d: 0.5, h: 0.6, up: 0.5, wall: 0xb5402f, walls: "planks", frame: 0xf0e4c8, roof: 0x6a5a48, door: 0x2a1c14 }, house); // prettier-ignore
      m.append(house, 1.5, 0.15, 1.9, 3.7);
      break;
    }
    case "tubs":
      for (const [i, [x, z]] of (
        [
          [-1.9, -1.8],
          [1.9, -1.8],
          [-1.9, 1.8],
          [1.9, 1.8],
        ] as const
      ).entries()) {
        // prettier-ignore
        barrel(kit, m, [x, 0, z], 0.68, 0.72, 0x2a1c14);
        m.add(bark, moved(greens.tree.wood, x, 0.55, z, i * 1.7, 0.5));
        m.add(crown([1.5, 1.35, 0.9]), moved(greens.tree.leaves, x, 0.55, z, i * 1.7, 0.5));
      }
      m.flat(kit.of("planks", 0xa67c4e)).box([0, 0.42, 0.2], [0.75, 0.05, 0.3], 0.02);
      for (const x of [-0.6, 0.6]) m.flat(dark).box([x, 0.2, 0.2], [0.05, 0.21, 0.25]);
      break;
    case "shed": {
      const h = new Model();
      cottage(kit, { w: 1.7, d: 1.5, h: 1.75, up: 1.1, wall: 0x9a7a54, walls: "planks", frame: 0x4a3826, roof: 0x4f6470, door: 0x3f6f8a, timber: true, chimney: 1.5 }, h); // prettier-ignore
      roundWindow(kit, h, [0.8, 1.15, 1.52], 0.34, 0x4a3826);
      for (const s of [-1, 1]) roundWindow(kit, h, [s * 1.72, 1.1, 0], 0.32, 0x4a3826, s);
      lantern(kit, h, [-1.2, 1.7, 1.9]);
      m.append(h, 0, 0, 0.3, Math.PI);
      const iron = kit.plain(0x3a3a3e, 0.35);
      m.round(kit.of("beechbark", 0xffffff, { baseColor: [0.7, 0.62, 0.5] })).lathe([[-0.1, 0.32], [0.5, 0.3], [0.51, 0.01]], 12, [-1.45, 0, -2.1], "y"); // prettier-ignore
      m.flat(iron).box([-1.45, 0.6, -2.1], [0.17, 0.09, 0.12], 0.02);
      m.flat(iron).box([-1.45, 0.75, -2.1], [0.32, 0.08, 0.15], 0.03);
      m.round(kit.of("limestone", 0xb8ae9c)).lathe([[-0.09, 0.02], [-0.09, 0.4], [0.09, 0.4], [0.09, 0.02]], 18, [1.6, 0.6, -2.1], "x"); // prettier-ignore
      for (const x of [1.45, 1.75]) m.round(dark).pipe([[x, 0, -2.45], [x, 0.62, -2.1], [x, 0, -1.75]], 0.04, 6); // prettier-ignore
      break;
    }
    case "stage": {
      m.flat(kit.of("planks", 0xa67c4e)).lathe([[0, 2.5], [0.42, 2.5], [0.45, 2.42], [0.46, 0.01]], 8, [0, 0, 0], "y"); // prettier-ignore
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + 0.393;
        const [x, z] = [Math.sin(a) * 2.25, Math.cos(a) * 2.25];
        m.round(kit.of("wood", 0xefe4cc)).lathe([[0.4, 0.13], [0.6, 0.075], [2.6, 0.065], [2.8, 0.13]], 9, [x, 0, z], "y"); // prettier-ignore
        const b = a + 0.785;
        const [u, v] = [Math.sin(b) * 2.25, Math.cos(b) * 2.25];
        m.round(kit.of("wood", 0xefe4cc)).pipe(
          [
            [x, 2.72, z],
            [u, 2.72, v],
          ],
          0.08,
          6,
        );
        if (i !== 3)
          m.round(kit.of("wood", 0xefe4cc)).pipe(
            [
              [x, 1.05, z],
              [u, 1.05, v],
            ],
            0.04,
            6,
          );
        ball(m.round(kit.glow([0xffb45c, 0xff7a4a, 0xffd98a][i % 3]!, 2.4, true)), [(x + u) / 2, 2.42, (z + v) / 2], 0.13, [1, 1.15, 1], 10); // prettier-ignore
      }
      m.round(kit.of("shingle", 0x9a3f4a)).lathe([[2.72, 2.4], [2.82, 2.65], [3.05, 2.1], [3.5, 1.2], [4.05, 0.6], [4.3, 0.12], [4.7, 0.015]], 24, [0, 0, 0], "y"); // prettier-ignore
      ball(m.round(brass), [0, 4.72, 0], 0.11, [1, 1, 1], 10);
      m.flat(kit.of("planks", 0x8a6240)).box([0, 0.18, -2.55], [0.6, 0.18, 0.28], 0.03);
      break;
    }
    case "loft": {
      for (const x of [-1.5, 1.5]) for (const z of [-1.4, 1.4]) m.round(dark).pipe([[x, 0, z], [x, 3, z]], 0.11, 8); // prettier-ignore
      m.flat(kit.of("planks", 0x9a7248)).box([0, 1.0, 0], [1.75, 0.07, 1.65], 0.02);
      m.flat(kit.of("planks", 0x7a5636)).box([0, 0.5, 0.2], [1.35, 0.5, 1.1], 0.03);
      roof(m, kit.of("wicker", 0xc2a058), 1.6, 1.6, 2.95, 1.7, 0.4, 0.24);
      for (const z of [-1, -0.33, 0.33, 1]) {
        m.round(dark).pipe(
          [
            [-1.5, 2.75, z],
            [1.5, 2.75, z],
          ],
          0.04,
          6,
        );
        for (let i = 0; i < 6; i++) {
          const x = -1.2 + i * 0.48;
          const hex = [0xd9a93a, 0x8a4a5a, 0x7f9a4a, 0xc9702c][(i + Math.round(z * 3) + 4) % 4]!;
          for (let k = 0; k < 7; k++) blade(m.round(kit.of("leaf", hex)), [x, 2.7, z], k * 0.9 + i, roll(0.6, 0.85), 0.12, -0.9, -0.3); // prettier-ignore
        }
      }
      m.round(wood).pipe(
        [
          [-0.3, 0, -2.4],
          [-0.3, 1.1, -1.6],
        ],
        0.04,
        6,
      );
      m.round(wood).pipe(
        [
          [0.3, 0, -2.4],
          [0.3, 1.1, -1.6],
        ],
        0.04,
        6,
      );
      for (let i = 1; i < 5; i++) m.round(wood).pipe([[-0.3, i * 0.22, -2.4 + i * 0.16], [0.3, i * 0.22, -2.4 + i * 0.16]], 0.028, 5); // prettier-ignore
      break;
    }
    case "teahouse": {
      m.flat(kit.of("planks", 0x8a5a3a)).box([0, 0.3, 0], [2.3, 0.12, 2.2], 0.03);
      for (const x of [-1, 1]) for (const z of [-1, 1]) { stone(kit, m, [x * 1.9, -0.06, z * 1.8], 0.34, 0.9); m.round(kit.of("wood", 0x9a3a2e)).pipe([[x * 1.75, 0.3, z * 1.65], [x * 1.75, 2.45, z * 1.65]], 0.1, 8); } // prettier-ignore
      const pane = kit.of("cloth", 0xf6ecd2, { emissive: [0.75, 0.42, 0.14], atNight: true });
      m.flat(pane).box([0, 1.35, 1.6], [1.7, 0.92, 0.04]);
      for (const x of [-1.7, 1.7]) m.flat(pane).box([x, 1.35, 0.6], [0.04, 0.92, 1]);
      for (let i = -3; i <= 3; i++) m.flat(dark).box([i * 0.55, 1.35, 1.58], [0.025, 0.92, 0.06]);
      for (const y of [0.45, 1.05, 1.65, 2.25]) m.flat(dark).box([0, y, 1.58], [1.7, 0.025, 0.06]);
      const slate = kit.of("shingle", 0x3f5a5e);
      const tier = (y: number, w: number, d: number, h: number): void => {
        const ring = (k: number, up: number): V3[] => Array.from({ length: 24 }, (_, i): V3 => {
          const a = (i / 24) * 6.283 + 0.785;
          const [s, c] = [Math.sin(a), Math.cos(a)];
          const l = Math.max(Math.abs(s), Math.abs(c));
          const corner = Math.min(Math.abs(s), Math.abs(c)) / l;
          return [(s / l) * w * k, y + up + 0.3 * corner ** 6 * k ** 3, (c / l) * d * k];
        }); // prettier-ignore
        m.round(slate).grid([ring(0.96, -0.12), ring(1, 0), ring(0.72, h * 0.32), ring(0.42, h * 0.68), ring(0.2, h)], true); // prettier-ignore
        m.round(slate).grid([ring(0.05, -0.1), ring(0.96, -0.12)], true);
      };
      tier(2.5, 2.75, 2.6, 0.95);
      m.flat(kit.of("wood", 0x9a3a2e)).box([0, 3.45, 0], [0.62, 0.22, 0.58]);
      tier(3.65, 1.25, 1.2, 0.85);
      ball(m.round(brass), [0, 4.55, 0], 0.13, [1, 1.3, 1], 10);
      for (const [x, z] of [
        [-0.8, -0.6],
        [0.85, -0.5],
      ] as const) {
        // prettier-ignore
        m.flat(kit.of("planks", 0xa67c4e)).lathe([[0.7, 0.4], [0.76, 0.4], [0.761, 0.01]], 12, [x, 0, z], "y");
        m.round(dark).pipe(
          [
            [x, 0.4, z],
            [x, 0.72, z],
          ],
          0.07,
          6,
        );
        ball(m.round(kit.of("plaster", 0x4a8a9a)), [x, 0.86, z], 0.12, [1.1, 0.85, 1], 10);
        for (const s of [-1, 1]) ball(m.round(kit.of("cloth", s > 0 ? 0xd9a93a : 0xb5402f)), [x + s * 0.55, 0.47, z], 0.24, [1, 0.35, 1], 10); // prettier-ignore
      }
      for (const s of [-1, 1]) ball(m.round(kit.glow(0xff8a4a, 2.6, true)), [s * 1.75, 2.05, -1.95], 0.19, [1, 1.2, 1], 12); // prettier-ignore
      door(kit, m, 0, 0.42, 1.65, 0x9a3a2e, 0x3c2a1a, 0.9);
      break;
    }
    case "glass": {
      const white = kit.of("wood", 0xeff2ea);
      const [w, d, h, up] = [4.1, 3.3, 1.7, 1.5];
      const pane = kit.material({ baseColor: [0.75, 0.9, 0.88], roughness: 0.05, opacity: 0.16 });
      m.flat(kit.of("limestone", 0xb5ab9a)).box([0, 0.12, d], [w, 0.22, 0.12], 0.03);
      for (const s of [-1, 1]) {
        m.flat(kit.of("limestone", 0xb5ab9a)).box([s * w, 0.12, 0], [0.12, 0.22, d], 0.03);
        m.flat(kit.of("limestone", 0xb5ab9a)).box([s * 2.5, 0.12, -d], [1.6, 0.22, 0.12], 0.03);
        for (let i = 0; i <= 4; i++) {
          const z = -d + (i / 4) * d * 2;
          m.flat(white).box([s * w, h / 2 + 0.15, z], [0.05, h / 2, 0.05]);
          m.round(white).pipe([[s * w, h + 0.1, z], [s * w * 0.55, h + up * 0.75, z], [0, h + up, z]], 0.05, 5); // prettier-ignore
        }
        for (const x of [0.33, 0.66]) for (const z of [-d, d]) m.flat(white).box([s * w * x, h * 0.6 + 0.2, z], [0.04, h * 0.55 + (1 - x) * 0.7, 0.04]); // prettier-ignore
        for (const y of [0.33, h + 0.1])
          m.round(white).pipe(
            [
              [s * w, y, -d],
              [s * w, y, d],
            ],
            0.05,
            5,
          );
        m.round(white).pipe([[s * w * 0.55, h + up * 0.75, -d], [s * w * 0.55, h + up * 0.75, d]], 0.035, 5); // prettier-ignore
        const p = m.flat(pane);
        p.face(
          [
            [s * w, 0.3, -d],
            [s * w, 0.3, d],
            [s * w, h + 0.1, d],
            [s * w, h + 0.1, -d],
          ],
          [s, 0, 0],
        );
        p.face([[s * w, h + 0.1, -d], [s * w, h + 0.1, d], [s * w * 0.55, h + up * 0.75, d], [s * w * 0.55, h + up * 0.75, -d]], [s, 0.7, 0]); // prettier-ignore
        p.face([[s * w * 0.55, h + up * 0.75, -d], [s * w * 0.55, h + up * 0.75, d], [0, h + up, d], [0, h + up, -d]], [s * 0.3, 1, 0]); // prettier-ignore
      }
      m.flat(pane).face([[-w, 0.3, d], [w, 0.3, d], [w, h + 0.1, d], [w * 0.55, h + up * 0.75, d], [0, h + up, d], [-w * 0.55, h + up * 0.75, d], [-w, h + 0.1, d]], [0, 0, 1]); // prettier-ignore
      m.round(white).pipe(
        [
          [0, h + up, -d],
          [0, h + up, d],
        ],
        0.07,
        6,
      );
      ball(m.round(brass), [0, h + up + 0.14, -d], 0.1, [1, 1, 1], 9);
      ball(m.round(brass), [0, h + up + 0.14, d], 0.1, [1, 1, 1], 9);
    }
  }
  return m;
}
/** A place that waits for a plan. */
export function signModel(kit: Kit): Model {
  const m = new Model();
  const dark = kit.of("wood", 0x5b4128);
  m.round(dark).pipe(
    [
      [0, -0.1, 0],
      [0, 1.1, 0],
    ],
    0.05,
    6,
  );
  m.flat(kit.of("planks", 0xb08a5a)).box([0, 1.0, -0.06], [0.45, 0.26, 0.03], 0.02);
  m.flat(kit.of("cloth", 0xefe2bd)).box([0, 1.0, -0.095], [0.36, 0.19, 0.006]);
  m.flat(kit.plain(0x3f6f8a, 0.9)).box([0, 0.98, -0.103], [0.16, 0.09, 0.003]);
  for (const [x, z] of [[-2.2, -2], [2.2, -2], [2.2, 2], [-2.2, 2]] as const) m.round(dark).pipe([[x, -0.1, z], [x, 0.35, z]], 0.04, 6); // prettier-ignore
  m.round(kit.of("cloth", 0xe8ddc0)).pipe([[-2.2, 0.3, -2], [2.2, 0.3, -2], [2.2, 0.3, 2], [-2.2, 0.3, 2], [-2.2, 0.3, -2]], 0.012, 4); // prettier-ignore
  return m;
}
/** An itch: flakes of old horn, dry and curling. */
export function itchModel(kit: Kit): Model {
  const m = new Model();
  const roll = dice(3);
  m.round(kit.of("scute", 0xd07a5a, { baseColor: [1.5, 0.75, 0.6] })).lathe([[0.02, 1.05], [0.07, 0.8], [0.08, 0.02]], 13, [0, 0, 0], "y"); // prettier-ignore
  for (let i = 0; i < 26; i++) blade(m.round(kit.of("scute", 0xe8b890, { baseColor: [2.4, 1.7, 1.25] })), [Math.sin(i * 2.4) * 0.19 * Math.sqrt(i), 0.05, Math.cos(i * 2.4) * 0.19 * Math.sqrt(i)], roll(0, 6.3), roll(0.24, 0.42), roll(0.2, 0.32), roll(0.4, 0.8), roll(-0.3, 0.2), 0.3); // prettier-ignore
  return m;
}
export function toolModels(kit: Kit): Record<"can" | "broom" | "rod" | "letter", Model> {
  const tin = kit.plain(0x4f8a8a, 0.35);
  const wood = kit.of("wood", 0xa98253);
  const can = new Model();
  can.round(tin).lathe(
    [
      [-0.32, 0.02],
      [-0.32, 0.15],
      [-0.08, 0.14],
      [-0.06, 0.1],
    ],
    14,
    [0, 0, 0.05],
    "y",
  );
  can.round(tin).pipe(
    [
      [0, -0.26, 0.17],
      [0, -0.16, 0.34],
      [0, 0.0, 0.47],
    ],
    0.028,
    7,
  );
  can.round(tin).lathe(
    [
      [0, 0.03],
      [0.05, 0.07],
      [0.06, 0.01],
    ],
    10,
    [0, 0.01, 0.47],
    "y",
  );
  can.round(tin).pipe(
    [
      [0, -0.08, -0.06],
      [0, 0.03, 0.03],
      [0, -0.07, 0.15],
    ],
    0.016,
    6,
  );
  const broom = new Model();
  broom.round(wood).pipe(
    [
      [0, 0.55, -0.12],
      [0, -0.5, 0.25],
    ],
    0.022,
    6,
  );
  for (let i = 0; i < 18; i++) blade(broom.round(kit.of("wicker", 0xd9b060)), [0, -0.45, 0.23], i * 0.35, 0.42, 0.05, -1, -0.2); // prettier-ignore
  const rod = new Model();
  rod.round(kit.of("wood", 0xc9a25e)).pipe(
    [
      [0, -0.1, -0.35],
      [0, 0.35, 0.8],
      [0, 0.95, 2.1],
    ],
    0.02,
    6,
  );
  const letter = new Model();
  letter.flat(kit.of("cloth", 0xf6efdc)).box([0, 0, 0], [0.13, 0.09, 0.006]);
  ball(letter.round(kit.plain(0xb5402f, 0.4)), [0, 0, 0.01], 0.03, [1, 1, 0.4], 8);
  return { can, broom, rod, letter };
}
