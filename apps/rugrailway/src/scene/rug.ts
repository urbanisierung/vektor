/** The rug: its slab, and a pile of real tufts near the eye. */
import type { MeshData } from "@vektor/engine";
import { Flat } from "@vektor/shell";
import { BOOKS, RUG } from "../core/room";
import { type Kit, random } from "../look/kit";

const [X0, , Z0] = RUG.min;
const [X1, TOP, Z1] = RUG.max;
/** The slab ends below the nominal top; the tufts stand up through it. */
const BACK = TOP - 0.05;
const TILES = [8, 6] as const;

export function buildRug(kit: Kit, dense: number, far: number): void {
  const { engine, m } = kit;
  const [w, d] = [X1 - X0, Z1 - Z0];
  // A soft edge all round: rings that go in and up. The picture lies on it once.
  const rings: [number, number][] = [
    [0, 0.004],
    [0.01, 0.06],
    [0.06, BACK - 0.02],
    [0.14, BACK],
  ];
  const vertices: number[] = [];
  const indices: number[] = [];
  const side = 48;
  const count = side * 4;
  const rim = (i: number): [number, number] => {
    const s = Math.floor(i / side);
    const t = (i % side) / side;
    return [
      [t, 0],
      [1, t],
      [1 - t, 1],
      [0, 1 - t],
    ][s] as [number, number];
  };
  for (const [inset, y] of rings)
    for (let i = 0; i < count; i++) {
      const [u, v] = rim(i);
      const wave = 0.05 * Math.sin(u * 23) * Math.sin(v * 19 + 1);
      const [a, b] = [
        X0 + inset + u * (w - 2 * inset) + (u === 0 || u === 1 ? wave : 0),
        Z0 + inset + v * (d - 2 * inset) + (v === 0 || v === 1 ? wave : 0),
      ];
      const out = y < 0.05 ? 0.7 : 0;
      vertices.push(a, y, b, (u - 0.5) * out, 1, (v - 0.5) * out, (a - X0) / w, (b - Z0) / d);
    }
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const [a, b, c, e] = [r * count + i, r * count + j, (r + 1) * count + j, (r + 1) * count + i];
      indices.push(a, c, b, a, e, c);
    }
  const last = (rings.length - 1) * count;
  const middle = vertices.length / 8;
  vertices.push((X0 + X1) / 2, BACK, (Z0 + Z1) / 2, 0, 1, 0, 0.5, 0.5);
  for (let i = 0; i < count; i++) indices.push(last + i, middle, last + ((i + 1) % count));
  kit.raw(
    m.rug,
    { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) },
    false,
  );

  // Fringes at the short sides.
  const fringe = new Flat();
  const r = random(4);
  for (const [x, s] of [
    [X0, -1],
    [X1, 1],
  ] as const)
    for (let z = Z0 + 0.1; z < Z1 - 0.05; z += 0.17) {
      const l = 0.55 + 0.2 * r();
      const bend = (r() - 0.5) * 0.25;
      fringe.pipe(
        [
          [x - s * 0.1, 0.07, z],
          [x + s * l * 0.5, 0.05, z + bend * 0.4],
          [x + s * l, 0.03, z + bend],
        ],
        0.03,
        4,
      );
    }
  kit.raw(m.sheet, fringe.build(), false);

  if (dense <= 0) return;
  const [nx, nz] = TILES;
  const own = engine.createTransforms(nx * nz);
  const places = new Float32Array(nx * nz * 16);
  const [tw, td] = [w / nx, d / nz];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const [cx, cz] = [X0 + (i + 0.5) * tw, Z0 + (j + 0.5) * td];
      places.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, BACK - 0.01, cz, 1], k * 16);
      engine.addBatch({
        mesh: engine.addMesh(tufts(cx, cz, tw, td, dense, k)),
        material: m.pile,
        transforms: own,
        instances: new Uint32Array([k]),
        castsShadow: false,
        far,
      });
    }
  own.write(places);
}

/** Tufts of one tile: loops of yarn, as three leaning blades each. */
function tufts(
  cx: number,
  cz: number,
  w: number,
  d: number,
  dense: number,
  seed: number,
): MeshData {
  const r = random(900 + seed);
  const rows = Math.round(d * dense);
  const across = Math.round(w * dense);
  const vertices: number[] = [];
  const indices: number[] = [];
  const size = 0.62 / dense;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < across; i++) {
      const x = ((i + 0.5 * (j % 2) + 0.5 * r()) / across - 0.5) * w;
      const z = ((j + 0.6 * r()) / rows - 0.5) * d;
      const [gx, gz] = [cx + x, cz + z];
      if (gx < X0 + 0.12 || gx > X1 - 0.12 || gz < Z0 + 0.12 || gz > Z1 - 0.12) continue;
      if (
        BOOKS.some(
          ({ min, max }) =>
            min[1] < 0.3 && gx > min[0] && gx < max[0] && gz > min[2] && gz < max[2],
        )
      )
        continue;
      const [u, v] = [(gx - X0) / (X1 - X0), (gz - Z0) / (Z1 - Z0)];
      // They lie the way feet and the loom have laid them.
      const lie = Math.sin(gx * 0.9 + Math.sin(gz * 0.7) * 1.6) * 0.8 + r() * 1.4;
      const lean = 0.035 + 0.05 * r();
      const h = 0.085 + 0.04 * r();
      const o = vertices.length / 8;
      const [tx, tz] = [x + Math.cos(lie) * lean, z + Math.sin(lie) * lean];
      const a0 = r() * 6;
      for (let k = 0; k < 3; k++) {
        const a = a0 + k * 2.094;
        const [px, pz] = [Math.cos(a), Math.sin(a)];
        vertices.push(x + px * size, 0, z + pz * size, px * 0.8, 0.6, pz * 0.8, u, v);
        vertices.push(
          tx + px * size * 0.55,
          h,
          tz + pz * size * 0.55,
          px * 0.35,
          0.94,
          pz * 0.35,
          u,
          v,
        );
      }
      for (let k = 0; k < 3; k++) {
        const [a, b] = [o + k * 2, o + ((k + 1) % 3) * 2];
        indices.push(a, a + 1, b + 1, a, b + 1, b);
      }
      indices.push(o + 1, o + 5, o + 3);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
