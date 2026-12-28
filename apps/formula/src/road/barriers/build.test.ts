import { readFile } from "node:fs/promises";
import { LAYOUT, openRoad, type Road } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { beforeAll, describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../../circuits";
import { buildBarriers, type Piece } from "./build";
import { edge, wallCurve, wrap } from "./curve";
import type { Span } from "./places";
import type { BarrierPlaces } from "./places";

type Triangle = number[];
const add = <T>(grid: Map<string, T[]>, key: string, value: T): void => {
  if (!grid.get(key)?.push(value)) grid.set(key, [value]);
};
const cross = (a: number[], b: number[]): number[] => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const CELL = 8;
const cell = (x: number, z: number): string => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

/** Every vertex in the world. */
function* placed(piece: Piece): Generator<Float64Array> {
  const { vertices } = piece.mesh;
  const count = piece.matrices ? piece.matrices.length / 16 : 1;
  for (let i = 0; i < count; i++) {
    const m = piece.matrices?.subarray(i * 16, i * 16 + 16);
    const out = new Float64Array((vertices.length / 8) * 3);
    for (let v = 0; v < vertices.length / 8; v++) {
      const [x, y, z] = vertices.subarray(v * 8, v * 8 + 3);
      for (let k = 0; k < 3; k++)
        out[v * 3 + k] = m
          ? m[k]! * x! + m[4 + k]! * y! + m[8 + k]! * z! + m[12 + k]!
          : [x!, y!, z!][k]!;
    }
    yield out;
  }
}

/** For copies the corners of their box do: far fewer. */
function* corners(piece: Piece): Generator<Float64Array> {
  const v = piece.mesh.vertices;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let o = 0; o < v.length; o += 8)
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k]!, v[o + k]!);
      high[k] = Math.max(high[k]!, v[o + k]!);
    }
  const box = new Float32Array(64);
  for (let c = 0; c < 8; c++)
    for (let k = 0; k < 3; k++) box[c * 8 + k] = (c >> k) & 1 ? high[k]! : low[k]!;
  yield* placed({ ...piece, mesh: { vertices: box, indices: new Uint32Array(0) } });
}

const solid = (p: Piece): boolean => p.near === 0 && !p.kind.startsWith("board");

const wasm = new URL("../../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);

describe.each(CIRCUITS.map((it, i) => [it.folder, i] as const))("%s", (_, index) => {
  let road: Road;
  let places: BarrierPlaces;
  let pieces: Piece[];
  let lean: Piece[];
  beforeAll(async () => {
    road = openRoad(await loadSim(await readFile(wasm), LAYOUT), index);
    places = CIRCUITS[index]!.barriers;
    pieces = buildBarriers(road, places, false);
    lean = buildBarriers(road, places, true);
  });

  test("no number is broken, normals are unit, faces turn outwards", () => {
    for (const { mesh, matrices, kind, look } of [...pieces, ...lean]) {
      expect(mesh.vertices.every(Number.isFinite), kind).toBe(true);
      expect(matrices?.every(Number.isFinite) ?? true, kind).toBe(true);
      const v = mesh.vertices;
      let long = 0;
      const turned: string[] = [];
      for (let o = 0; o < v.length; o += 8)
        long = Math.max(long, Math.abs(Math.hypot(v[o + 3]!, v[o + 4]!, v[o + 5]!) - 1));
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => mesh.indices[i + k]! * 8) as [
          number,
          number,
          number,
        ];
        const u = [0, 1, 2].map((k) => v[b + k]! - v[a + k]!);
        const w = [0, 1, 2].map((k) => v[c + k]! - v[a + k]!);
        const n = [
          u[1]! * w[2]! - u[2]! * w[1]!,
          u[2]! * w[0]! - u[0]! * w[2]!,
          u[0]! * w[1]! - u[1]! * w[0]!,
        ];
        const faces = [0, 1, 2].reduce(
          (sum, k) => sum + n[k]! * (v[a + 3 + k]! + v[b + 3 + k]!),
          0,
        );
        if (faces < -1e-9) turned.push([v[a]!, v[a + 2]!].map((x) => x.toFixed(2)).join(" "));
      }
      expect(long, `${kind} ${look}`).toBeLessThan(1e-3);
      expect(turned.slice(0, 5), `${kind} ${look}`).toEqual([]);
    }
  });

  test("the places cover the whole lap once", () => {
    for (const side of [places.left, places.right]) {
      const spans = side.base.toSorted((a, b) => a.from - b.from);
      for (const [i, span] of spans.entries()) {
        expect(span.to).toBe(spans[(i + 1) % spans.length]!.from);
      }
      const total = spans.reduce((sum, s) => sum + wrap(s.to - s.from, road.length), 0);
      expect(total).toBeCloseTo(road.length, 6);
      for (const o of side.openings) {
        const within = (s: Span): boolean =>
          wrap(o - s.from + 4, road.length) < wrap(s.to - s.from, road.length) + 8;
        expect(side.tyres.some(within), `opening ${o}`).toBe(false);
      }
    }
  });

  describe.each([
    ["full", () => pieces],
    ["lean", () => lean],
  ])("%s", (_level, all) => {
    test("the face of every barrier is where cars hit", () => {
      /** By the cell they are in: triangles that stand once, and copies of a mesh by their origin. */
      const fixed = new Map<string, Triangle[]>();
      const copies = new Map<string, [Piece, number][]>();
      for (const piece of all()) {
        if (!solid(piece) || piece.kind === "fence") continue;
        if (piece.matrices) {
          for (let i = 0; i < piece.matrices.length; i += 16)
            add(copies, cell(piece.matrices[i + 12]!, piece.matrices[i + 14]!), [piece, i]);
          continue;
        }
        const [p] = [...placed(piece)];
        for (let i = 0; i < piece.mesh.indices.length; i += 3) {
          const t = [0, 1, 2].flatMap((k) => {
            const v = piece.mesh.indices[i + k]! * 3;
            return [p![v]!, p![v + 1]!, p![v + 2]!];
          });
          const xs = [t[0]!, t[3]!, t[6]!];
          const zs = [t[2]!, t[5]!, t[8]!];
          for (let x = Math.floor(Math.min(...xs) / CELL); x <= Math.max(...xs) / CELL; x++)
            for (let z = Math.floor(Math.min(...zs) / CELL); z <= Math.max(...zs) / CELL; z++)
              add(fixed, `${x},${z}`, t);
        }
      }
      /** What stands within a few metres of a point, seen along `n` there. */
      const around = (c: readonly number[], n: readonly number[]): Triangle[] => {
        const found = new Set<Triangle>();
        const keep = (t: Triangle): void => {
          const along = [0, 3, 6].map((k) => (t[k]! - c[0]!) * n[2]! - (t[k + 2]! - c[2]!) * n[0]!);
          if (Math.max(...along) > -0.8 && Math.min(...along) < 0.8) found.add(t);
        };
        for (let i = -1; i <= 1; i++)
          for (let k = -1; k <= 1; k++) {
            const key = cell(c[0]! + i * CELL, c[2]! + k * CELL);
            for (const t of fixed.get(key) ?? []) keep(t);
            for (const [piece, at] of copies.get(key) ?? []) {
              const m = piece.matrices!.subarray(at, at + 16);
              if (Math.hypot(m[12]! - c[0]!, m[14]! - c[2]!) > 5) continue;
              const { vertices, indices } = piece.mesh;
              for (let j = 0; j < indices.length; j += 3) {
                const t: number[] = [];
                for (let q = 0; q < 3; q++) {
                  const [x, y, z] = vertices.subarray(indices[j + q]! * 8, indices[j + q]! * 8 + 3);
                  for (let a = 0; a < 3; a++)
                    t.push(m[a]! * x! + m[4 + a]! * y! + m[8 + a]! * z! + m[12 + a]!);
                }
                keep(t);
              }
            }
          }
        return [...found];
      };
      /** Distance along the ray to the first triangle. */
      const hit = (near: Triangle[], o: number[], d: number[]): number => {
        let best = Infinity;
        for (const t of near) {
          // Rays are level: most triangles lie above or below, and there are millions of pairs.
          if (Math.max(t[1]!, t[4]!, t[7]!) < o[1]! - 1e-3) continue;
          if (Math.min(t[1]!, t[4]!, t[7]!) > o[1]! + 1e-3) continue;
          const e = [t[3]! - t[0]!, t[4]! - t[1]!, t[5]! - t[2]!];
          const f = [t[6]! - t[0]!, t[7]! - t[1]!, t[8]! - t[2]!];
          const p = cross(d, f);
          const det = dot(e, p);
          if (Math.abs(det) < 1e-12) continue;
          const s = [o[0]! - t[0]!, o[1]! - t[1]!, o[2]! - t[2]!];
          const u = dot(s, p) / det;
          const q = cross(s, e);
          const v = dot(d, q) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const along = dot(f, q) / det;
          if (along > 0) best = Math.min(best, along);
        }
        return best;
      };
      const wrong: string[] = [];
      for (const right of [false, true]) {
        const side = right ? places.right : places.left;
        const curve = wallCurve(road, right);
        for (let s = 3; s < road.length; s += 10) {
          if (side.openings.some((o) => wrap(s - o + 1, road.length) < 3.6)) continue;
          const bare = (b: Span & { kind: string }): boolean =>
            b.kind === "none" &&
            wrap(s - b.from + 1, road.length) < wrap(b.to - b.from, road.length) + 2;
          if (side.base.some(bare)) continue;
          let closest = Infinity;
          const middle = curve.at(s);
          const near = around(middle.p, middle.n);
          for (let ds = -0.4; ds <= 0.4; ds += 0.1) {
            const { p, n } = curve.at(s + ds);
            for (let y = 0.08; y < 0.98; y += 0.01) {
              const from = [p[0] - n[0] * 3, p[1] + y, p[2] - n[2] * 3];
              closest = Math.min(closest, hit(near, from, [n[0], 0, n[2]]) - 3);
            }
          }
          if (!(Math.abs(closest) <= 0.08))
            wrong.push(`${right ? "right" : "left"} ${s}: ${closest.toFixed(3)}`);
        }
      }
      expect(wrong).toEqual([]);
    });

    test("nothing but boards stands on the road side of the line", () => {
      const curves = [wallCurve(road, false), wallCurve(road, true)];
      const grid = new Map<string, { p: readonly number[]; n: readonly number[] }[]>();
      for (const curve of curves)
        for (let s = 0; s < road.length; s += 0.25) {
          const spot = curve.at(s);
          const key = cell(spot.p[0], spot.p[2]);
          if (!grid.get(key)?.push(spot)) grid.set(key, [spot]);
        }
      let worst = 0;
      let where = "";
      for (const piece of all()) {
        if (piece.kind.startsWith("board")) continue;
        // A box round a tyre stands further out than the tyre: of those, look at every eleventh in full.
        const exact = !piece.matrices || piece.kind.startsWith("stack");
        const some = piece.kind.startsWith("stack")
          ? {
              ...piece,
              matrices: piece.matrices!.filter((_value, i) => Math.floor(i / 16) % 11 === 0),
            }
          : piece;
        for (const vertices of exact ? placed(some) : corners(piece))
          for (let v = 0; v < vertices.length; v += 3) {
            const [x, z] = [vertices[v]!, vertices[v + 2]!];
            let best = Infinity;
            let off = 0;
            for (let i = -1; i <= 1; i++)
              for (let k = -1; k <= 1; k++)
                for (const { p, n } of grid.get(cell(x + i * CELL, z + k * CELL)) ?? []) {
                  // The road below a bridge is another matter.
                  if (Math.abs(vertices[v + 1]! - p[1]!) > 4.5) continue;
                  const d = (x - p[0]!) ** 2 + (z - p[2]!) ** 2;
                  if (d < best) [best, off] = [d, (x - p[0]!) * n[0]! + (z - p[2]!) * n[2]!];
                }
            if (-off > worst)
              [worst, where] = [-off, `${piece.kind} at ${x.toFixed(1)} ${z.toFixed(1)}`];
          }
      }
      expect(worst, where).toBeLessThan(0.05);
    });
  });

  test("boards stand off the road, three before every braking point", () => {
    // Between the walls of a street there may be no room for any.
    if (places.braking.length === 0) return;
    const fronts = pieces.find((p) => p.kind === "board")!;
    expect(fronts.matrices!.length / 16).toBe(places.braking.length * 3);
    for (const { s, side } of places.braking)
      for (const metres of places.boards) {
        const right = side === "right";
        const at = wrap(s - metres, road.length);
        expect(edge(road, at, right, "wall") - edge(road, at, right, "width")).toBeGreaterThan(3);
      }
  });
});
