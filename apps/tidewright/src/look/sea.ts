/**
 * The sea, the pools and what runs between them: a sheet of six-sided tiles that ride on the waves. The deeper the ground below, the
 * less of it shines through. A tile lies wherever a wet cell has air above it, and nowhere else: what is walled in looks dry because it is.
 */
import type { Batch, MaterialId, MeshId, Transforms } from "@vektor/engine";
import { B, FULL } from "../core/blocks";
import { around, cellOf, COLUMNS, CORNER, DEEP, HIGH, SIDE_X, SIDE_Z, STEP, WIDE, xOf, yOf, zOf } from "../core/grid"; // prettier-ignore
import type { World } from "../core/world";
import { type Kit, rgb, Shape } from "./kit";
import { ACROSS, DOWN, PIECE, pieceOf } from "./mesh";

/** Metres of depth to which a tile is of each kind, how much it hides, and its colour. */
const DEPTHS: readonly [to: number, hides: number, colour: number][] = [
  [0.35, 0.2, 0xaeeedb],
  [0.85, 0.36, 0x6fdccb],
  [1.6, 0.54, 0x36bcbc],
  [3, 0.74, 0x1c9cad],
  [99, 0.9, 0x137a96],
];
const TILES = 300;
const EDGES = 170;
const FALLS = 90;
const PANES = 140;

interface Piece {
  x: number;
  z: number;
  dirty: boolean;
  /** Per kind of depth. */
  sheets: ({ transforms: Transforms; matrices: Float32Array<ArrayBuffer>; count: number; drawn: number } | null)[]; // prettier-ignore
  /** Per tile: x, z, height of a pool or NaN for the sea, how far it follows the waves, kind, slot. */
  tiles: Float32Array;
  count: number;
  edges: { transforms: Transforms; matrices: Float32Array<ArrayBuffer>; list: Float32Array; count: number; drawn: number } | null; // prettier-ignore
  /** Water that stands behind glass, seen from the dry side. */
  panes: { transforms: Transforms; matrices: Float32Array<ArrayBuffer>; drawn: number; count: number } | null; // prettier-ignore
  falls: { transforms: Transforms; matrices: Float32Array<ArrayBuffer>; drawn: number; count: number } | null; // prettier-ignore
}

export class Sea {
  private readonly pieces: Piece[] = [];
  private readonly batches: Batch[] = [];
  private readonly meshes: MeshId[] = [];
  private readonly tile: MeshId;
  private readonly edge: MeshId;
  private readonly fall: MeshId;
  private readonly pane: MeshId;
  private readonly thick: MaterialId;
  private readonly looks: MaterialId[];
  private readonly foam: MaterialId;
  private readonly white: MaterialId;
  private readonly far: Transforms;
  private readonly farAt = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  private turn = 0;
  private below = false;
  private layer = -1;
  /** Height and slopes at a place, of the last `wave`. */
  private h = 0;
  private sx = 0;
  private sz = 0;
  storm = 0;

  constructor(
    private readonly kit: Kit,
    private readonly world: World,
  ) {
    const { engine } = kit;
    const s = new Shape();
    // A tile: a flat middle and a rim that leans down, so that each one catches the light by itself.
    for (const [r, y, lean] of [
      [CORNER * 0.62, 0, 0.03],
      [CORNER * 1.002, -0.028, 0.17],
    ] as const)
      // prettier-ignore
      for (let k = 0; k < 6; k++) {
        const a = ((k + 0.5) * Math.PI) / 3;
        s.vertex(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * lean, 1, Math.sin(a) * lean, 0, 0); // prettier-ignore
      }
    for (let k = 1; k < 5; k++) s.triangle(0, k + 1, k);
    for (let k = 0; k < 6; k++) s.quad(k, (k + 1) % 6, 6 + ((k + 1) % 6), 6 + k);
    this.tile = this.mesh(s);
    // Foam along side 0, a metre "thick" to be scaled.
    const e = new Shape();
    for (const [x, y] of [
      [0, 0],
      [1, 0],
    ] as const)
      // prettier-ignore
      for (const z of [-1, 1]) e.vertex(-x, y, z * CORNER * 0.52, 0, 1, 0, 0, 0);
    e.quad(0, 2, 3, 1);
    this.edge = this.mesh(e);
    // Water that falls over side 0, a metre high.
    const f = new Shape();
    for (const [y, out] of [
      [0, 0],
      [-0.25, 0.07],
      [-1, 0.1],
    ] as const)
      // prettier-ignore
      for (const z of [-1, 1]) f.vertex(out, y, (z * CORNER) / 2, 1, 0.2, 0, 0, 0);
    f.quad(0, 1, 3, 2);
    f.quad(2, 3, 5, 4);
    this.fall = this.mesh(f);
    const g = new Shape();
    for (const y of [0, -1]) for (const z of [-1, 1]) g.vertex(0, y, (z * CORNER) / 2, 1, 0, 0, 0, 0); // prettier-ignore
    g.quad(0, 1, 3, 2);
    this.pane = this.mesh(g);
    this.thick = engine.addMaterial({ baseColor: rgb(0x178b9c, 0.75), roughness: 0.6, opacity: 0.6 }); // prettier-ignore
    this.looks = DEPTHS.map(([, opacity, colour]) =>
      engine.addMaterial({ baseColor: rgb(colour, 0.8), roughness: 0.09, opacity }),
    );
    this.foam = engine.addMaterial({ baseColor: [0.95, 1, 0.98], roughness: 0.9, opacity: 0.62 });
    this.white = engine.addMaterial({ baseColor: [0.75, 0.95, 0.95], roughness: 0.35, opacity: 0.6 }); // prettier-ignore
    for (let p = 0; p < ACROSS * DOWN; p++)
      this.pieces.push({
        x: xOf((p % ACROSS) * PIECE + PIECE / 2),
        z: zOf(Math.min(DEEP - 1, Math.floor(p / ACROSS) * PIECE + PIECE / 2) * WIDE),
        dirty: true,
        sheets: DEPTHS.map(() => null),
        tiles: new Float32Array(TILES * 6),
        count: 0,
        edges: null,
        falls: null,
        panes: null,
      });
    // Beyond the islands, out to the horizon.
    this.far = engine.createTransforms(1);
    const ring = new Shape();
    const [near, wide] = [78.4, 1500];
    const at = [-wide, -400, -160, -near, near, 160, 400, wide];
    for (const z of at) for (const x of at) ring.vertex(x, 0, z, 0, 1, 0, x / 11, z / 11);
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 7; i++) {
        if (i === 3 && j === 3) continue;
        const a = j * 8 + i;
        ring.quad(a, a + 8, a + 9, a + 1);
      }
    this.batches.push(
      engine.addBatch({ mesh: this.mesh(ring), material: kit.sea({ baseColor: rgb(0x137a96, 0.72), roughness: 1 }), transforms: this.far, instances: new Uint32Array([0]), castsShadow: false }), // prettier-ignore
    );
  }
  private mesh(s: Shape): MeshId {
    const id = this.kit.engine.addMesh(s.build());
    this.meshes.push(id);
    return id;
  }
  private pool(
    count: number,
    mesh: MeshId,
    material: MaterialId,
  ): { transforms: Transforms; matrices: Float32Array<ArrayBuffer> } {
    // prettier-ignore
    const transforms = this.kit.engine.createTransforms(count);
    this.batches.push(
      this.kit.engine.addBatch({ mesh, material, transforms, instances: Uint32Array.from({ length: count }, (_, i) => i), castsShadow: false }), // prettier-ignore
    );
    return { transforms, matrices: new Float32Array(count * 16) };
  }

  /** A cell got wet or dry, or a block stands where water was. */
  change(cell: number): void {
    const c = Math.floor(cell / HIGH);
    this.pieces[pieceOf(c)]!.dirty = true;
    for (const o of around(c)) if (c + o >= 0 && c + o < COLUMNS) this.pieces[pieceOf(c + o)]!.dirty = true; // prettier-ignore
  }

  /** Looks where the surface is in a piece. */
  private survey(p: number): void {
    const piece = this.pieces[p]!;
    const { blocks, water } = this.world;
    piece.dirty = false;
    piece.count = 0;
    const [q0, r0] = [(p % ACROSS) * PIECE, Math.floor(p / ACROSS) * PIECE];
    for (const sheet of piece.sheets) if (sheet) sheet.count = 0;
    let edges = 0;
    let falls = 0;
    let panes = 0;
    const last = Math.min(HIGH - 2, 50);
    for (let r = r0; r < Math.min(DEEP, r0 + PIECE); r++)
      for (let q = q0; q < Math.min(WIDE, q0 + PIECE); q++) {
        const c = r * WIDE + q;
        const o = cellOf(c, 0);
        for (let y = 2; y <= last; y++) {
          const cell = o + y;
          const share = water.at(cell);
          if (share > 0.3) {
            const by = around(c);
            for (let k = 0; k < 6; k++) {
              const n = c + by[k]!;
              if (n < 0 || n >= COLUMNS || blocks[cellOf(n, y)] !== B.glass || panes >= PANES) continue; // prettier-ignore
              piece.panes ??= { ...this.pool(PANES, this.pane, this.thick), drawn: 0, count: 0 };
              const [cos, sin] = [SIDE_X[k]!, SIDE_Z[k]!];
              piece.panes.matrices.set([cos, 0, sin, 0, 0, share * STEP, 0, 0, -sin, 0, cos, 0, xOf(c) + cos * 0.48, yOf(y) + share * STEP, zOf(c) + sin * 0.48, 1], panes++ * 16); // prettier-ignore
            }
          }
          if (share <= 0.01 || (share > 0.97 && FULL[blocks[cell + 1]!]) || water.at(cell + 1) > 0.01) continue; // prettier-ignore
          let ground = y;
          while (ground > 0 && !FULL[blocks[o + ground - 1]!]) ground--;
          const deep = (y + share - ground) * STEP;
          let kind = 0;
          while (deep > DEPTHS[kind]![0]) kind++;
          if (piece.count >= TILES) break;
          const isSea = water.sea[cell] !== 0 && share > 0;
          const sheet = (piece.sheets[kind] ??= { ...this.pool(TILES, this.tile, this.looks[kind]!), count: 0, drawn: 0 }); // prettier-ignore
          const t = piece.count++ * 6;
          const high = yOf(y) + share * STEP;
          // Fresh water in a flooded room is lower than the sea.
          const level = yOf(0) + water.level * STEP;
          const follows = isSea && Math.abs(high - level) < 0.02;
          const { tiles } = piece;
          tiles[t] = xOf(c);
          tiles[t + 1] = zOf(c);
          tiles[t + 2] = follows ? NaN : high;
          tiles[t + 3] = follows ? Math.min(1, 0.35 + deep * 0.35) : 0.12;
          tiles[t + 4] = kind;
          tiles[t + 5] = sheet.count++;
          const by = around(c);
          for (let k = 0; k < 6; k++) {
            const n = c + by[k]!;
            if (n < 0 || n >= COLUMNS) continue;
            const beside = cellOf(n, y);
            if (FULL[blocks[beside]!]) {
              if (edges >= EDGES) continue;
              piece.edges ??= { ...this.pool(EDGES, this.edge, this.foam), list: new Float32Array(EDGES * 5), count: 0, drawn: 0 }; // prettier-ignore
              const e = edges++ * 5;
              const { list } = piece.edges;
              list[e] = xOf(c) + SIDE_X[k]! * 0.5;
              list[e + 1] = zOf(c) + SIDE_Z[k]! * 0.5;
              list[e + 2] = k;
              list[e + 3] = tiles[t + 2]!;
              list[e + 4] = tiles[t + 3]!;
              continue;
            }
            // Runs over into something lower.
            let foot = y;
            while (foot > 1 && water.at(cellOf(n, foot)) <= 0.01 && !FULL[blocks[cellOf(n, foot - 1)]!]) foot--; // prettier-ignore
            const lower = yOf(foot) + water.at(cellOf(n, foot)) * STEP;
            const drop = high - lower;
            if (drop < 0.16 || falls >= FALLS || (share < 0.12 && drop < 0.4)) continue;
            piece.falls ??= { ...this.pool(FALLS, this.fall, this.white), drawn: 0, count: 0 };
            const m = piece.falls.matrices;
            const i = falls++ * 16;
            const [cos, sin] = [SIDE_X[k]!, SIDE_Z[k]!];
            m.set([cos, 0, sin, 0, 0, drop, 0, 0, -sin, 0, cos, 0, xOf(c) + cos * 0.5, high, zOf(c) + sin * 0.5, 1], i); // prettier-ignore
          }
        }
      }
    if (piece.edges) piece.edges.count = edges;
    if (piece.panes) {
      const { panes: f } = piece;
      if (f.drawn > panes) f.matrices.fill(0, panes * 16, f.drawn * 16);
      if (panes > 0 || f.drawn > 0) f.transforms.write(f.matrices);
      f.drawn = panes;
    }
    if (piece.falls) {
      const { falls: f } = piece;
      f.count = falls;
      if (f.drawn > falls) f.matrices.fill(0, falls * 16, f.drawn * 16);
      if (falls > 0 || f.drawn > 0) f.transforms.write(f.matrices);
      f.drawn = falls;
    }
  }

  private wave(x: number, z: number, t: number): void {
    const big = 1 + 1.3 * this.storm;
    const a = x * 0.42 + z * 0.23 + t * 1.05;
    const b = -x * 0.31 + z * 0.66 + t * 1.35;
    const c = x * 1.25 - z * 0.85 + t * 1.9;
    const d = x * 1.7 + z * 1.9 - t * 2.3;
    this.h = (0.045 * Math.sin(a) + 0.03 * Math.sin(b) + 0.013 * Math.sin(c)) * big;
    this.sx = (0.034 * Math.cos(a) - 0.026 * Math.cos(b) + 0.034 * Math.cos(c) + 0.03 * Math.cos(d)) * big; // prettier-ignore
    this.sz = (0.022 * Math.cos(a) + 0.05 * Math.cos(b) - 0.026 * Math.cos(c) + 0.034 * Math.cos(d)) * big; // prettier-ignore
  }
  /** Height of the sea at a place, metres. */
  height(x: number, z: number, t: number): number {
    this.wave(x, z, t);
    return yOf(0) + this.world.water.level * STEP + this.h;
  }
  private place(piece: Piece, t: number, near: boolean): void {
    const level = yOf(0) + this.world.water.level * STEP;
    const flip = this.below ? -1 : 1;
    const { tiles } = piece;
    for (let i = 0; i < piece.count; i++) {
      const o = i * 6;
      const [x, z, own, follows] = [tiles[o]!, tiles[o + 1]!, tiles[o + 2]!, tiles[o + 3]!];
      this.wave(x, z, t);
      const m = piece.sheets[tiles[o + 4]!]!.matrices;
      const s = tiles[o + 5]! * 16;
      m[s] = 1;
      m[s + 1] = this.sx * follows;
      m[s + 5] = flip;
      m[s + 9] = this.sz * follows;
      // Seen from below its other side has to face the eye.
      m[s + 10] = 1;
      m[s + 12] = x;
      m[s + 13] = (own === own ? own : level) + this.h * follows;
      m[s + 14] = z;
      m[s + 15] = 1;
      if (flip < 0) {
        // Turned over about x: the triangles keep their way round.
        m[s + 10] = -1;
        m[s + 9] = -m[s + 9]!;
      }
    }
    for (const sheet of piece.sheets) {
      if (!sheet || (sheet.count === 0 && sheet.drawn === 0)) continue;
      if (sheet.drawn > sheet.count) sheet.matrices.fill(0, sheet.count * 16, sheet.drawn * 16);
      sheet.drawn = sheet.count;
      sheet.transforms.write(sheet.matrices);
    }
    const { edges } = piece;
    if (!edges) return;
    const count = near ? edges.count : 0;
    for (let i = 0; i < count; i++) {
      const o = i * 5;
      const [x, z, k, own, follows] = [edges.list[o]!, edges.list[o + 1]!, edges.list[o + 2]!, edges.list[o + 3]!, edges.list[o + 4]!]; // prettier-ignore
      this.wave(x, z, t);
      const wide = own === own ? 0.05 : 0.1 + 0.055 * Math.sin(t * 1.3 + x * 1.1 + z * 0.8) + 0.03 * Math.sin(t * 2.1 - x * 2.3); // prettier-ignore
      const s = i * 16;
      const m = edges.matrices;
      const [cos, sin] = [SIDE_X[k]!, SIDE_Z[k]!];
      m[s] = cos * wide;
      m[s + 1] = 0;
      m[s + 2] = sin * wide;
      m[s + 5] = 1;
      m[s + 8] = -sin;
      m[s + 10] = cos;
      m[s + 12] = x;
      m[s + 13] = (own === own ? own : level) + this.h * follows + 0.012;
      m[s + 14] = z;
      m[s + 15] = 1;
    }
    if (edges.drawn > count) edges.matrices.fill(0, count * 16, edges.drawn * 16);
    if (count > 0 || edges.drawn > 0) edges.transforms.write(edges.matrices);
    edges.drawn = count;
  }

  /** `all`: everything at once, at the beginning. */
  update(time: number, below: boolean, all = false): void {
    const { x, z, water } = this.world;
    const layer = Math.ceil(water.level * 4);
    if (layer !== this.layer) {
      // Another quarter of a layer: depths and shores are elsewhere.
      this.layer = layer;
      for (const piece of this.pieces) piece.dirty = true;
    }
    const turned = below !== this.below;
    this.below = below;
    this.farAt[13] = yOf(0) + water.level * STEP - 0.05;
    this.far.write(this.farAt);
    const n = this.pieces.length;
    // Near ones move in every frame, the others take turns.
    const reach = this.kit.phone ? 15 : 27;
    let surveys = all ? n : 0;
    for (let p = 0; p < n; p++) {
      const piece = this.pieces[p]!;
      const d = Math.hypot(piece.x - x, piece.z - z);
      const near = d < reach + PIECE / 2;
      if (!all && !near) continue;
      if (piece.dirty) this.survey(p);
      this.place(piece, time, d < 46);
    }
    if (all) return;
    const some = turned ? n : this.kit.phone ? 5 : 11;
    for (let i = 0; i < some; i++) {
      const p = (this.turn = (this.turn + 1) % n);
      const piece = this.pieces[p]!;
      const d = Math.hypot(piece.x - x, piece.z - z);
      if (d < reach + PIECE / 2) continue;
      if (piece.dirty && surveys++ < 5) this.survey(p);
      this.place(piece, time, d < 46);
    }
  }
  destroy(): void {
    for (const b of this.batches) this.kit.engine.removeBatch(b);
    for (const m of this.meshes) this.kit.engine.removeMesh(m);
  }
}
