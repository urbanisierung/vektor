/** Keeps the pieces of the islands on the graphics card what they are in the world. */
import type { Batch, MeshId } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import { around, COLUMNS, disc, HIGH, xOf, zOf } from "../core/grid";
import type { World } from "../core/world";
import { type Kit, Shape } from "./kit";
import { ACROSS, buildPiece, DOWN, PIECE, pieceOf, Shade } from "./mesh";

interface Piece {
  mesh: MeshId;
  batch: Batch;
}
export class Land {
  private readonly pieces: Piece[][] = Array.from({ length: ACROSS * DOWN }, () => []);
  private readonly dirty = new Set<number>();
  private readonly urgent = new Set<number>();
  /** Columns around which the light has changed. */
  private readonly shaded = new Set<number>();
  readonly shade: Shade;
  private readonly earth = new Shape();
  private readonly stone = new Shape();
  private readonly middles: [number, number][] = [];

  constructor(
    private readonly kit: Kit,
    private readonly world: World,
  ) {
    this.shade = new Shade(world.blocks);
    for (let p = 0; p < ACROSS * DOWN; p++) {
      const c = Math.min(COLUMNS - 1, (Math.floor(p / ACROSS) * PIECE + PIECE / 2) * ACROSS * PIECE + (p % ACROSS) * PIECE + PIECE / 2); // prettier-ignore
      this.middles.push([xOf(c), zOf(c)]);
    }
  }
  async build(progress?: (share: number) => void): Promise<void> {
    this.shade.all();
    for (let p = 0; p < this.pieces.length; p++) {
      await breathe();
      this.make(p);
      progress?.(p / this.pieces.length);
    }
  }
  private make(p: number): void {
    const { kit, world, earth, stone } = this;
    const { engine } = kit;
    for (const { mesh, batch } of this.pieces[p]!) {
      engine.removeBatch(batch);
      engine.removeMesh(mesh);
    }
    const made: Piece[] = [];
    // Worn edges from near by only.
    const seam = kit.phone ? 19 : kit.lean ? 24 : 40;
    for (const coarse of [false, true]) {
      earth.clear();
      stone.clear();
      buildPiece(world.blocks, this.shade.dark, p, earth, stone, coarse);
      for (const [shape, material] of [
        [earth, kit.ground],
        [stone, kit.rock],
      ] as const) {
        // prettier-ignore
        if (shape.indices === 0) continue;
        const from = shape.build();
        // Its middle is its origin, which the distance is measured from.
        const [x, z] = this.middles[p]!;
        for (let o = 0; o < from.vertices.length; o += 8) {
          from.vertices[o]! -= x;
          from.vertices[o + 2]! -= z;
        }
        const mesh = engine.addMesh(from);
        const batch = engine.addBatch({ mesh, material, transforms: this.place(), instances: new Uint32Array([p]), ...(coarse ? { near: seam } : { far: seam }) }); // prettier-ignore
        made.push({ mesh, batch });
      }
    }
    this.pieces[p] = made;
  }
  private places: ReturnType<Kit["engine"]["createTransforms"]> | null = null;
  private place(): NonNullable<typeof this.places> {
    if (!this.places) {
      this.places = this.kit.engine.createTransforms(this.pieces.length);
      const m = new Float32Array(this.pieces.length * 16);
      for (const [i, [x, z]] of this.middles.entries()) m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1], i * 16); // prettier-ignore
      this.places.write(m);
    }
    return this.places;
  }

  /** A cell is another one: its piece and those that share an edge with it. `now`: somebody is looking at it. */
  change(cell: number, now: boolean): void {
    const c = Math.floor(cell / HIGH);
    const set = now ? this.urgent : this.dirty;
    set.add(pieceOf(c));
    for (const o of around(c)) if (c + o >= 0 && c + o < COLUMNS) set.add(pieceOf(c + o));
    this.shaded.add(c);
  }
  update(): void {
    if (this.shaded.size > 0) {
      const columns = new Set<number>();
      let some = 0;
      const most = Math.max(6, this.shaded.size / 24);
      for (const c of this.shaded) {
        for (const n of disc(c, 7)) if (n >= 0 && n < COLUMNS) columns.add(n);
        this.shaded.delete(c);
        if (++some >= most) break;
      }
      this.shade.around([...columns], (c) => {
        const p = pieceOf(c);
        if (!this.urgent.has(p)) this.dirty.add(p);
      });
    }
    // What is under one's hands at once, the rest one piece a frame.
    for (const p of this.urgent) {
      this.make(p);
      this.dirty.delete(p);
    }
    this.urgent.clear();
    const { x, z } = this.world;
    let [next, least] = [-1, Infinity];
    for (const p of this.dirty) {
      const [mx, mz] = this.middles[p]!;
      const d = (mx - x) ** 2 + (mz - z) ** 2;
      if (d < least) [next, least] = [p, d];
    }
    if (next < 0) return;
    this.dirty.delete(next);
    this.make(next);
  }
  get settled(): boolean {
    return this.dirty.size + this.urgent.size + this.shaded.size === 0;
  }
  destroy(): void {
    for (const piece of this.pieces)
      for (const { mesh, batch } of piece) {
        this.kit.engine.removeBatch(batch);
        this.kit.engine.removeMesh(mesh);
      }
  }
}
