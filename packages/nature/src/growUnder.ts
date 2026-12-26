/** What lies under the trees: ferns, bushes, fallen branches, stones. Only in the picture. */
import type { MeshData } from "@vektor/engine";
import { add, cross, dot, scale, sub, type V3 } from "@vektor/shell";
import {
  along,
  blend,
  type Branch,
  curve,
  DETAIL,
  jitter,
  rng,
  round,
  Soup,
  taper,
  TAU,
  unit,
  UP,
  wood,
} from "./grow";
import { card, CELLS, facing, foliage, spread, type Clump } from "./leaves";
import type { Tree } from "./trees";

/** A rosette of arching fronds, each a ribbon of the fern cell. */
export function growFern(shape = 0): Tree {
  const levels = [
    [13, 6],
    [9, 3],
    [6, 2],
  ].map(([fronds, pieces], l) => {
    const r = rng(shape * 31 + 11);
    const out = new Soup();
    const cell = CELLS.fern;
    for (let f = 0; f < fronds!; f++) {
      const d = round((f / fronds!) * TAU + r(-0.3, 0.3));
      const reach = r(0.55, 0.9);
      const high = r(0.3, 0.75);
      const path = curve(
        [d[0] * 0.04, 0, d[2] * 0.04],
        [d[0] * reach * 0.4, high * 1.3, d[2] * reach * 0.4],
        [d[0] * reach, high * r(0.3, 0.6), d[2] * reach],
        pieces!,
        r,
      );
      // Fewer fronds far off are wider.
      const width = r(0.3, 0.4) * (1 + l * 0.3);
      const across: V3 = [-d[2], 0, d[0]];
      const folded = l === 0;
      const columns = folded ? 3 : 2;
      const ids = path.map((p, j) => {
        const t = j / pieces!;
        const way = along(path, t).way;
        const up = unit(cross(across, way));
        const face = up[1] < 0 ? scale(up, -1) : up;
        return Array.from({ length: columns }, (_, i) => {
          const x = i / (columns - 1);
          const q = blend(
            [p, 1],
            [across, width * (x - 0.5)],
            [face, folded ? Math.abs(x - 0.5) * width * 0.35 : 0],
          );
          const normal = unit(blend([face, 0.6], [UP, 0.4]));
          return out.vertex(
            q,
            normal,
            cell.u0 + (cell.u1 - cell.u0) * x,
            cell.v1 + (cell.v0 - cell.v1) * t,
          );
        });
      });
      const flip = dot(cross(across, along(path, 0).way), UP) < 0;
      for (let j = 0; j < pieces!; j++) {
        for (let i = 0; i + 1 < columns; i++) {
          const [a, b] = [ids[j]![i]!, ids[j]![i + 1]!];
          const [c, e] = [ids[j + 1]![i + 1]!, ids[j + 1]![i]!];
          if (flip) {
            out.tri(a, c, b);
            out.tri(a, e, c);
          } else {
            out.tri(a, b, c);
            out.tri(a, c, e);
          }
        }
      }
    }
    return { wood: null, leaves: out.build() };
  });
  return { levels };
}

/** A knee to chest high bush: a few stems inside a mound of leafy twigs. */
export function growBush(shape = 0): Tree {
  const r = rng(shape * 37 + 19);
  const stems: Branch[] = Array.from({ length: 7 }, (_, i) => {
    const d = round(i * 2.4 + r(-0.3, 0.3));
    const end: V3 = [d[0] * r(0.25, 0.6), r(0.6, 1), d[2] * r(0.25, 0.6)];
    const path = curve(
      [d[0] * 0.05, -0.1, d[2] * 0.05],
      [d[0] * 0.1, 0.6, d[2] * 0.1],
      end,
      3,
      r,
      0.05,
    );
    return { path, radii: taper(path, 0.03, 0.008), order: 1 };
  });
  const clumps: Clump[] = Array.from({ length: 70 }, (_, i) => {
    const a = i * 2.39996;
    const y = 1 - (i + 0.5) / 70;
    const s = Math.sqrt(1 - y * y);
    const d: V3 = [Math.cos(a) * s, y, Math.sin(a) * s];
    const deep = r(0.45, 1);
    const at: V3 = [d[0] * 0.75 * deep, 0.15 + d[1] * 0.85 * deep, d[2] * 0.75 * deep];
    const axis = unit(add(d, jitter(r, 0.6)));
    const long = r(0.38, 0.55);
    return { at, axis, length: long, width: long, shade: Math.round((1 - deep) * 9) };
  });
  const order = spread(clumps);
  const levels = [70, 30, 16].map((n, l) => {
    const leaves = new Soup();
    const grow = (70 / n) ** (l === 2 ? 0.55 : 0.45);
    order.slice(0, n).forEach((c, i) => {
      foliage(leaves, c, CELLS.bush, [0, 0.2, 0], grow, l === 2, i);
    });
    const stem = l === 2 ? null : wood(stems, l === 0 ? 300 : 90, DETAIL[l]!).build();
    return { wood: stem, leaves: leaves.build() };
  });
  return { levels };
}

/** A dead limb on the ground, with its side branches and some dry twigs still on it. */
export function growFallenBranch(shape = 0): Tree {
  const r = rng(shape * 41 + 23);
  const main = curve(
    [-1.4, 0.07, r(-0.2, 0.2)],
    [0, 0.16, r(-0.5, 0.5)],
    [1.4, 0.05, 0],
    9,
    r,
    0.05,
  );
  const branches: Branch[] = [
    { path: main, radii: taper(main, 0.11, 0.035), order: 0, broken: true },
  ];
  const twigs: { at: V3; axis: V3 }[] = [];
  for (let i = 0; i < 6; i++) {
    const { at, way } = along(main, 0.15 + 0.14 * i);
    const side = i % 2 === 0 ? 1 : -1;
    const dir = unit([way[0] - way[2] * side, r(0, 0.45), way[2] + way[0] * side]);
    const end = blend([at, 1], [dir, r(0.4, 0.9)]);
    const path = curve(at, blend([at, 0.5], [end, 0.5], [UP, 0.1]), end, 3, r, 0.06);
    branches.push({ path, radii: taper(path, 0.04, 0.012), order: 1, broken: i % 3 === 0 });
    twigs.push({ at: path[2]!, axis: unit(add(dir, jitter(r, 0.4))) });
  }
  const levels = [6, 3, 0].map((n, l) => {
    const leaves = new Soup();
    for (const t of twigs.slice(0, n || 2)) {
      const face = facing(t.axis, UP);
      card(
        leaves,
        { base: t.at, axis: t.axis, face, length: 0.55, width: 0.5, droop: 0.12, shade: 0 },
        CELLS.dryTwig,
        sub(t.at, UP),
        l === 0,
      );
    }
    const stem = wood(l === 2 ? branches.slice(0, 3) : branches, [700, 260, 70][l]!, DETAIL[l]!);
    return { wood: stem.build(), leaves: leaves.build() };
  });
  return { levels };
}

interface Plane {
  n: V3;
  h: number;
}

/**
 * A block of limestone: a cube-sphere pressed against the planes it broke along. `sharp` is how
 * hard the edges are; a soft maximum over the planes rounds them.
 */
function block(
  planes: readonly Plane[],
  middle: V3,
  sharp: number,
  cuts: readonly number[],
): MeshData[] {
  const surface = (d: V3): V3 => {
    let sum = 0;
    for (const p of planes) sum += (Math.max(0, dot(d, p.n)) / p.h) ** sharp;
    // Weathering: shallow hollows and a ledge of bedding.
    const rough =
      0.035 * Math.sin(7 * d[0] + 3 * d[1]) * Math.sin(6 * d[2] - 4 * d[1]) +
      0.022 * Math.sin(17 * d[1] + 3 * d[0] + 2 * d[2]);
    return add(middle, scale(d, sum ** (-1 / sharp) * (1 + rough)));
  };
  return cuts.map((n) => {
    const points: V3[] = [];
    const seen = new Map<string, number>();
    const faces: number[] = [];
    for (let face = 0; face < 6; face++) {
      const axis = face >> 1;
      const sign = face % 2 === 0 ? 1 : -1;
      const id = (i: number, j: number): number => {
        const c = [0, 0, 0] as [number, number, number];
        c[axis] = sign;
        c[(axis + 1) % 3] = Math.tan((((2 * i) / n - 1) * Math.PI) / 4);
        c[(axis + 2) % 3] = Math.tan((((2 * j) / n - 1) * Math.PI) / 4);
        const d = unit(c);
        const key = d.map((x) => Math.round(x * 1e5)).join();
        let at = seen.get(key);
        if (at === undefined) {
          at = points.push(surface(d)) - 1;
          seen.set(key, at);
        }
        return at;
      };
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const [a, b, c, d] = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
          if (sign > 0) faces.push(a, b, c, a, c, d);
          else faces.push(a, c, b, a, d, c);
        }
      }
    }
    const normals: V3[] = points.map(() => [0, 0, 0]);
    for (let t = 0; t < faces.length; t += 3) {
      const [a, b, c] = [points[faces[t]!]!, points[faces[t + 1]!]!, points[faces[t + 2]!]!];
      const area = cross(sub(b, a), sub(c, a));
      for (let k = 0; k < 3; k++) normals[faces[t + k]!] = add(normals[faces[t + k]!]!, area);
    }
    const vertices = new Float32Array(points.length * 8);
    points.forEach((p, i) => vertices.set([...p, ...unit(normals[i]!), 0, 0], i * 8));
    return { vertices, indices: new Uint32Array(faces) };
  });
}

/** Six broken faces about a box of the given half sizes, and a few chipped corners. */
function broken(seed: number, half: V3, chips: number): Plane[] {
  const r = rng(seed);
  const turn = r(0, TAU);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const planes: Plane[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const n: [number, number, number] = [r(-0.16, 0.16), r(-0.16, 0.16), r(-0.16, 0.16)];
      n[axis] = sign;
      const u = unit(n);
      planes.push({
        n: [c * u[0] + s * u[2], u[1], c * u[2] - s * u[0]],
        h: half[axis]! * r(0.9, 1.05),
      });
    }
  }
  for (let i = 0; i < chips; i++) {
    const n = unit([r(-1, 1), r(-0.3, 1), r(-1, 1)]);
    const corner = Math.abs(n[0]) * half[0] + Math.abs(n[1]) * half[1] + Math.abs(n[2]) * half[2];
    planes.push({ n, h: corner * r(0.68, 0.8) });
  }
  return planes;
}

/** Levels nearest first. A half sunk block, radius 1.1 at scale 1. */
export function growBoulder(shape: number): MeshData[] {
  const half: V3 = [
    [0.98, 0.72, 0.86],
    [1.02, 0.66, 0.8],
    [0.86, 0.8, 0.94],
  ][shape % 3] as [number, number, number];
  return block(broken(shape * 13 + 5, half, 7), [0, 0.3, 0], 34, [11, 6, 3]);
}

/** Levels nearest first. A loose stone of about half a metre. */
export function growStone(shape: number): MeshData[] {
  const half: V3 = [
    [0.27, 0.14, 0.2],
    [0.2, 0.17, 0.19],
    [0.31, 0.1, 0.24],
  ][shape % 3] as [number, number, number];
  return block(broken(shape * 17 + 9, half, 6), [0, 0.06, 0], 16, [5, 3, 2]);
}
