/** Snow and straw that can be dug: smooth outlines around the soft cells, in squares that are made anew when something in them changes. */
import type { Batch, MeshData, MeshId } from "@vektor/engine";
import type { Level } from "../core/level";
import { isSolid, M } from "../core/tuning";
import type { World } from "../core/world";
import type { Kit, Placed } from "./kit";

/** Metres to a cell. */
export const CELL = 0.25;
/** The lane in which they walk, from back to front, and the wall behind it. */
export const FRONT = 0.72;
export const BACK = -0.95;
export const DEEP = -3.4;
const SIDE = 16;

/** Vertices and corners that grow as needed and are used again. */
class Heap {
  private v = new Float32Array(1 << 14);
  private i = new Uint32Array(1 << 13);
  count = 0;
  corners = 0;
  clear(): void {
    this.count = this.corners = 0;
  }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    if ((this.count + 1) * 8 > this.v.length) {
      const v = new Float32Array(this.v.length * 2);
      v.set(this.v);
      this.v = v;
    }
    const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    this.v.set([x, y, z, nx * l, ny * l, nz * l, x, -y], this.count * 8);
    return this.count++;
  }
  tri(a: number, b: number, c: number): void {
    if (this.corners + 3 > this.i.length) {
      const i = new Uint32Array(this.i.length * 2);
      i.set(this.i);
      this.i = i;
    }
    this.i[this.corners++] = a;
    this.i[this.corners++] = b;
    this.i[this.corners++] = c;
  }
  data(): MeshData {
    return { vertices: this.v.slice(0, this.count * 8), indices: this.i.slice(0, this.corners) };
  }
}
const heap = new Heap();
type Cells = (x: number, y: number) => number;
/** Cells of one kind; what else is solid holds the outline, so that no gap opens between snow and wall. */
export interface Stuff {
  of(m: number): boolean;
  colour: number;
  texture: "snow" | "thatch";
}
export const STUFFS: readonly Stuff[] = [
  { of: (m) => m === M.snow || m === M.slide, colour: 0xe4ecff, texture: "snow" },
  { of: (m) => m === M.loose, colour: 0xc9d0ff, texture: "snow" },
  { of: (m) => m === M.thatch, colour: 0xc79a55, texture: "thatch" },
];

/** The outline of one kind of cells within a box, from z `back` to `front`. */
export function skin(
  at: Cells,
  of: (m: number) => boolean,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  back: number,
  front: number,
): MeshData {
  // prettier-ignore
  heap.clear();
  // How full it is around a corner of the grid, smoothed; the border of a straight edge stays exactly where it is.
  const full = (x: number, y: number): number => {
    const m = at(x, y);
    return of(m) || (isSolid(m) && m !== M.board && m !== M.glass) ? 1 : 0;
  };
  const value = (x: number, y: number): number => {
    let sum = 0;
    for (let dy = -2; dy < 2; dy++)
      for (let dx = -2; dx < 2; dx++)
        sum += full(x + dx, y + dy) * (dx === -2 || dx === 1 ? 1 : 2) * (dy === -2 || dy === 1 ? 1 : 2); // prettier-ignore
    return sum / 36;
  };
  const wide = x1 - x0 + 3;
  const high = y1 - y0 + 3;
  const field = new Float32Array(wide * high);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) field[j * wide + i] = value(x0 - 1 + i, y0 - 1 + j);
  const f = (x: number, y: number): number => field[(y - y0 + 1) * wide + x - x0 + 1]!;
  const slope = (x: number, y: number): [number, number] => {
    const i = Math.min(x1, Math.max(x0, Math.floor(x)));
    const j = Math.min(y1, Math.max(y0, Math.floor(y)));
    const [u, v] = [x - i, y - j];
    const [a, b, c, d] = [f(i, j), f(i + 1, j), f(i, j + 1), f(i + 1, j + 1)];
    return [-((b - a) * (1 - v) + (d - c) * v), -((c - a) * (1 - u) + (d - b) * u)];
  };
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const own = at(x, y);
      if (isSolid(own) && !of(own)) continue;
      if (!of(own)) {
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++)
          for (let dx = -1; dx <= 1 && !near; dx++) near = of(at(x + dx, y + dy));
        if (!near) continue;
      }
      const corner = [f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)];
      const inside = corner.map((v) => v >= 0.5);
      if (!inside.includes(true)) continue;
      if (!inside.includes(false)) {
        // Whole rows of whole cells are one face.
        const at4 = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as const; // prettier-ignore
        const ids = at4.map(([a, b]) => heap.vertex(a * CELL, b * CELL, front, 0, 0, 1));
        heap.tri(ids[0]!, ids[1]!, ids[2]!);
        heap.tri(ids[0]!, ids[2]!, ids[3]!);
        continue;
      }
      const ring: [number, number, boolean][] = [];
      const places = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as const; // prettier-ignore
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        if (inside[k]) ring.push([places[k]![0], places[k]![1], false]);
        if (inside[k] === inside[n]) continue;
        const t = (0.5 - corner[k]!) / (corner[n]! - corner[k]!);
        ring.push([places[k]![0] + (places[n]![0] - places[k]![0]) * t, places[k]![1] + (places[n]![1] - places[k]![1]) * t, true]); // prettier-ignore
      }
      const ids = ring.map(([a, b, edge]) => {
        if (!edge) return heap.vertex(a * CELL, b * CELL, front, 0, 0, 1);
        const [nx, ny] = slope(a, b);
        const l = Math.sqrt(nx * nx + ny * ny) || 1;
        return heap.vertex(a * CELL, b * CELL, front, (nx / l) * 0.9, (ny / l) * 0.9, 0.6);
      });
      for (let k = 2; k < ids.length; k++) heap.tri(ids[0]!, ids[k - 1]!, ids[k]!);
      for (let k = 0; k < ring.length; k++) {
        const [p, q] = [ring[k]!, ring[(k + 1) % ring.length]!];
        if (!p[2] || !q[2]) continue;
        const four = [p, q].flatMap(([a, b]) => {
          const [nx, ny] = slope(a, b);
          return [
            heap.vertex(a * CELL, b * CELL, front, nx, ny, 0.12),
            heap.vertex(a * CELL, b * CELL, back, nx, ny, 0),
          ];
        });
        heap.tri(four[0]!, four[1]!, four[3]!);
        heap.tri(four[0]!, four[3]!, four[2]!);
      }
    }
  return heap.data();
}

interface Piece {
  mesh: MeshId;
  batch: Batch;
}
/** What a square was made of, as one number. */
const sum = (at: Cells, x0: number, y0: number): number => {
  let n = 2166136261;
  for (let y = y0 - 3; y < y0 + SIDE + 3; y++)
    for (let x = x0 - 3; x < x0 + SIDE + 3; x++) n = Math.imul(n ^ at(x, y), 16777619);
  return n;
};
export interface Ground {
  /** Makes anew what has changed. */
  update(world: World): void;
  clear(): void;
}
export function createGround(kit: Kit, level: Level, placed: Placed): Ground {
  const { engine } = kit;
  const { w, h, cells } = level;
  const was: Cells = (x, y) =>
    // Beyond the edges it goes on as it is there.
    cells[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]!;
  const materials = STUFFS.map((s) => kit.of(s.texture, s.colour));
  // Behind the lane it stays as it was, a little darker: what one sees in a tunnel.
  STUFFS.forEach((s, i) => {
    if (i === 1) return;
    const dark = kit.of(s.texture, i === 0 ? 0x9aa8d4 : 0x7d5c33);
    kit.put1(skin(was, s.of, 0, 0, w, h, DEEP, BACK), dark, placed);
  });
  const [wide, high] = [Math.ceil(w / SIDE), Math.ceil(h / SIDE)];
  const pieces = new Map<number, Piece>();
  const made = new Int32Array(wide * high);
  const make = (cx: number, cy: number, at: Cells): void => {
    const now = sum(at, cx * SIDE, cy * SIDE);
    if (made[cy * wide + cx] === now) return;
    made[cy * wide + cx] = now;
    STUFFS.forEach((s, i) => {
      const key = (cy * wide + cx) * STUFFS.length + i;
      const old = pieces.get(key);
      if (old) {
        engine.removeBatch(old.batch);
        engine.removeMesh(old.mesh);
        pieces.delete(key);
      }
      const data = skin(at, s.of, cx * SIDE, cy * SIDE, Math.min(w, (cx + 1) * SIDE), Math.min(h, (cy + 1) * SIDE), i === 1 ? DEEP : BACK, FRONT + 0.05); // prettier-ignore
      if (data.indices.length === 0) return;
      const mesh = engine.addMesh(data);
      const batch = engine.addBatch({ mesh, material: materials[i]!, transforms: kit.still, instances: new Uint32Array([0]) }); // prettier-ignore
      pieces.set(key, { mesh, batch });
    });
  };
  for (let cy = 0; cy < high; cy++) for (let cx = 0; cx < wide; cx++) make(cx, cy, was);
  return {
    update(world) {
      const { dirty } = world;
      if (dirty.x1 < 0) return;
      const at: Cells = (x, y) =>
        world.cells[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]!;
      const [x0, y0] = [dirty.x0, dirty.y0].map((v) => Math.max(0, Math.floor((v - 2) / SIDE)));
      const x1 = Math.min(wide - 1, Math.floor((dirty.x1 + 2) / SIDE));
      const y1 = Math.min(high - 1, Math.floor((dirty.y1 + 2) / SIDE));
      for (let cy = y0!; cy <= y1; cy++) for (let cx = x0!; cx <= x1; cx++) make(cx, cy, at);
      dirty.x1 = dirty.y1 = -1;
    },
    clear() {
      for (const { mesh, batch } of pieces.values()) {
        engine.removeBatch(batch);
        engine.removeMesh(mesh);
      }
      pieces.clear();
    },
  };
}
