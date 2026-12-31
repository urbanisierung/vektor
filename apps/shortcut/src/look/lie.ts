/** Where things lie: a cell is two metres for a gnome, and on the terraces each step goes down a little. */
import { beside, Edge, type Maze } from "../core/maze";

export const CELL = 2;
const STEP = 0.62;
/** Share of a cell on each side of a step that slopes. */
const SLOPE = 0.34;

export class Lie {
  /** Height of each row. */
  readonly rows: Float32Array;
  readonly midX: number;
  readonly midZ: number;
  constructor(
    readonly maze: Maze,
    terraced: boolean,
  ) {
    const { w, h } = maze;
    this.rows = new Float32Array(h);
    this.midX = (w - 1) / 2;
    this.midZ = (h - 1) / 2;
    if (!terraced) return;
    for (let y = h - 2; y >= 0; y--) {
      let step = 0;
      let hedges = 0;
      for (let x = 0; x < w; x++) {
        const e = maze.edge[(y * w + x) * 4 + 1]!;
        if (e === Edge.drop || e === Edge.stairs) step++;
        if (e === Edge.hedge) hedges++;
      }
      this.rows[y] = this.rows[y + 1]! + (step > 0 && hedges === 0 ? STEP : 0);
    }
  }
  x(cx: number): number {
    return (cx - this.midX) * CELL;
  }
  z(cy: number): number {
    return (cy - this.midZ) * CELL;
  }
  cx(x: number): number {
    return x / CELL + this.midX;
  }
  cy(z: number): number {
    return z / CELL + this.midZ;
  }
  /** Of the ground, at a place in cells. `walled`: beside a wall, where it does not slope. */
  y(cx: number, cy: number): number {
    const { rows, maze } = this;
    const last = rows.length - 1;
    const row = Math.min(last, Math.max(0, Math.round(cy)));
    const off = cy - row;
    const own = rows[row]!;
    const other = Math.min(last, Math.max(0, row + Math.sign(off)));
    if (rows[other] === own || Math.abs(off) < 0.5 - SLOPE) return own;
    const x = Math.min(maze.w - 1, Math.max(0, Math.round(cx)));
    const c = row * maze.w + x;
    const d = off > 0 ? 1 : 3;
    const e = maze.edge[c * 4 + d]!;
    if (e === Edge.wall || e === Edge.hedge || beside(maze, c, d) < 0) return own;
    const t = (Math.abs(off) - 0.5 + SLOPE) / SLOPE;
    return own + ((rows[other]! - own) / 2) * Math.min(1, t);
  }
}
