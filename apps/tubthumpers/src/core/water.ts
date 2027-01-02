/** The water: a square grid of heights that swing like a drum skin. Whatever pushes it makes waves, and the waves push back. */
import { probe, type TubShape } from "./tub";

/** Metres between two heights. */
export const CELL = 0.75;
/** Tiles of so many cells a side are drawn: look/water.ts. */
export const TILE = 15;
/** Metres a second at which waves run. */
export const RUN = 8.5;
const STEP = 1 / 60;
const PULL = ((RUN * RUN) / (CELL * CELL)) * STEP;
/** Lowest and highest: the floor must stay under water. */
const LOW = -1.05;
const HIGH = 2.6;

/** What `at` found. Reused. */
export const spot = { h: 0, v: 0, sx: 0, sz: 0 };

export class Water {
  readonly nx: number;
  readonly nz: number;
  /** x and z of the first height. */
  readonly x0: number;
  readonly z0: number;
  readonly h: Float64Array;
  readonly v: Float64Array;
  /** 1 where there is water. */
  readonly wet: Uint8Array;
  /** 0..1, how white it is. */
  readonly foam: Float64Array;
  /** Indices of wet cells, and the four beside each (itself where there is wall). */
  private readonly cells: Int32Array;
  private readonly beside: Int32Array;

  constructor(readonly shape: TubShape) {
    // Whole tiles, with the pipes, and a little more than the tub.
    this.nx = Math.ceil(((shape.long + 5.5) * 2) / CELL / TILE) * TILE + 1;
    this.nz = Math.ceil((shape.wide * 2) / CELL / TILE) * TILE + 1;
    this.x0 = (-(this.nx - 1) / 2) * CELL;
    this.z0 = (-(this.nz - 1) / 2) * CELL;
    const n = this.nx * this.nz;
    this.h = new Float64Array(n);
    this.v = new Float64Array(n);
    this.foam = new Float64Array(n);
    this.wet = new Uint8Array(n);
    const cells: number[] = [];
    for (let k = 0; k < this.nz; k++)
      for (let i = 0; i < this.nx; i++) {
        const c = k * this.nx + i;
        const edge = i === 0 || k === 0 || i === this.nx - 1 || k === this.nz - 1;
        if (edge || probe(shape, this.x0 + i * CELL, 0, this.z0 + k * CELL) < -0.2) continue;
        this.wet[c] = 1;
        cells.push(c);
      }
    this.cells = Int32Array.from(cells);
    this.beside = new Int32Array(cells.length * 4);
    cells.forEach((c, j) => {
      [c - 1, c + 1, c - this.nx, c + this.nx].forEach((o, s) => {
        this.beside[j * 4 + s] = this.wet[o] ? o : c;
      });
    });
  }

  step(calm: number): void {
    const { cells, beside, h, v, foam } = this;
    const rest = 1 - calm * STEP;
    for (let j = 0; j < cells.length; j++) {
      const c = cells[j]!;
      const o = j * 4;
      const here = h[c]!;
      const lap = h[beside[o]!]! + h[beside[o + 1]!]! + h[beside[o + 2]!]! + h[beside[o + 3]!]! - 4 * here; // prettier-ignore
      // The spring keeps the level; steep crests break and lose speed.
      let a = lap * PULL - here * 0.35 * STEP;
      if (here > 1.1) a -= (here - 1.1) * 6 * STEP;
      v[c] = (v[c]! + a) * rest;
    }
    for (let j = 0; j < cells.length; j++) {
      const c = cells[j]!;
      const o = j * 4;
      let y = h[c]! + v[c]! * STEP;
      if (y < LOW || y > HIGH) {
        y = y < LOW ? LOW : HIGH;
        v[c] = 0;
      }
      h[c] = y;
      // Foam spreads a little and dies away; crests make some.
      const f = foam[c]!;
      const around = (foam[beside[o]!]! + foam[beside[o + 1]!]! + foam[beside[o + 2]!]! + foam[beside[o + 3]!]!) / 4; // prettier-ignore
      let next = f + (around - f) * 0.035;
      next *= 0.991;
      if (y > 0.75) next += (y - 0.75) * 0.05;
      foam[c] = next > 1 ? 1 : next;
    }
  }

  /** Height, its speed and its slopes at a place, into `spot`. */
  at(x: number, z: number): number {
    let gx = (x - this.x0) / CELL;
    let gz = (z - this.z0) / CELL;
    const [mx, mz] = [this.nx - 1.001, this.nz - 1.001];
    gx = gx < 0 ? 0 : gx > mx ? mx : gx;
    gz = gz < 0 ? 0 : gz > mz ? mz : gz;
    const i = Math.floor(gx);
    const k = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - k;
    const c = k * this.nx + i;
    const { h, v } = this;
    const a = h[c]!;
    const b = h[c + 1]!;
    const d = h[c + this.nx]!;
    const e = h[c + this.nx + 1]!;
    spot.h = (a + (b - a) * fx) * (1 - fz) + (d + (e - d) * fx) * fz;
    spot.sx = ((b - a) * (1 - fz) + (e - d) * fz) / CELL;
    spot.sz = ((d - a) * (1 - fx) + (e - b) * fx) / CELL;
    spot.v = (v[c]! + (v[c + 1]! - v[c]!) * fx) * (1 - fz) + (v[c + this.nx]! + (v[c + this.nx + 1]! - v[c + this.nx]!) * fx) * fz; // prettier-ignore
    return spot.h;
  }

  /** Calls `by` for wet cells within `r`: index, distance squared over r squared, and offsets. */
  private near(
    x: number,
    z: number,
    r: number,
    by: (c: number, q: number, dx: number, dz: number) => void,
  ): void {
    // prettier-ignore
    const i0 = Math.max(1, Math.ceil((x - r - this.x0) / CELL));
    const i1 = Math.min(this.nx - 2, Math.floor((x + r - this.x0) / CELL));
    const k0 = Math.max(1, Math.ceil((z - r - this.z0) / CELL));
    const k1 = Math.min(this.nz - 2, Math.floor((z + r - this.z0) / CELL));
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const c = k * this.nx + i;
        if (!this.wet[c]) continue;
        const dx = this.x0 + i * CELL - x;
        const dz = this.z0 + k * CELL - z;
        const q = (dx * dx + dz * dz) / (r * r);
        if (q < 1) by(c, q, dx, dz);
      }
  }
  /** Something comes down (below 0) or up: speed at the middle. A rim of water goes the other way, so that none is lost. */
  push(x: number, z: number, r: number, speed: number): void {
    this.near(x, z, r * 1.6, (c, q) => {
      // Zero in sum over the disc.
      const s = q * 2.56;
      this.v[c]! += speed * (s < 1 ? (1 - s) * (1 - s) : -0.34 * (1 - q) * (s - 1));
    });
  }
  /**
   * A crescent of water that runs along (dx, dz): it is given the speed that it has while it travels, so nearly nothing runs back.
   */
  crescent(x: number, z: number, dx: number, dz: number, high: number, half: number): void {
    const deep = 1.5;
    this.near(x, z, half, (c, _q, ox, oz) => {
      const along = ox * dx + oz * dz;
      const side = (ox * dz - oz * dx) / half;
      // Its horns stay behind.
      const s = (along + side * side * 1.4) / deep;
      if (s < -1 || s > 1) return;
      const across = 1 - side * side;
      const w = (1 - s * s) * (1 - s * s) * across;
      const slope = ((-4 * s * (1 - s * s)) / deep) * across;
      this.h[c] = this.h[c]! + high * w;
      this.v[c]! -= RUN * high * slope;
      this.foam[c] = Math.min(1, this.foam[c]! + w * 0.4 * high);
    });
  }
  froth(x: number, z: number, r: number, amount: number): void {
    this.near(x, z, r, (c, q) => {
      this.foam[c] = Math.min(1, this.foam[c]! + amount * (1 - q));
    });
  }
  /** Draws the level towards a funnel. */
  funnel(x: number, z: number, r: number, deep: number): void {
    this.near(x, z, r, (c, q) => {
      const want = -deep * (1 - q) * (1 - q);
      this.v[c]! += (want - this.h[c]!) * 0.55;
      this.v[c]! *= 0.92;
      this.foam[c] = Math.min(1, this.foam[c]! + 0.03 * (1 - q) * q * 4);
    });
  }
  /** All of the same height: for a new kick-off. */
  settle(share: number): void {
    for (let i = 0; i < this.h.length; i++) {
      this.h[i]! *= share;
      this.v[i]! *= share;
    }
  }
}
