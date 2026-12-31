/** Ways through a scene: a grid of quarter metres, and the shortest way over it with its corners cut. */
import type { Place, Spot3 } from "./places";

const CELL = 0.25;
/** How near one comes to what stands around. */
const BODY = 0.12;

export class Floor {
  private readonly wide: number;
  private readonly deep: number;
  private readonly free: Uint8Array;
  private readonly from: Int32Array;
  private readonly cost: Float32Array;
  constructor(readonly place: Place) {
    const [x0, z0, x1, z1] = place.floor;
    this.wide = Math.round((x1 - x0) / CELL) + 1;
    this.deep = Math.round((z1 - z0) / CELL) + 1;
    const n = this.wide * this.deep;
    this.free = new Uint8Array(n);
    this.from = new Int32Array(n);
    this.cost = new Float32Array(n);
    for (let i = 0; i < n; i++) this.free[i] = this.open(this.x(i), this.z(i)) ? 1 : 0;
  }
  private x(i: number): number {
    return this.place.floor[0] + (i % this.wide) * CELL;
  }
  private z(i: number): number {
    return this.place.floor[1] + Math.floor(i / this.wide) * CELL;
  }
  open(x: number, z: number): boolean {
    const [x0, z0, x1, z1] = this.place.floor;
    if (x < x0 - 0.01 || x > x1 + 0.01 || z < z0 - 0.01 || z > z1 + 0.01) return false;
    return !this.place.solid.some(([a, b, c, d]) => x > a - BODY && x < c + BODY && z > b - BODY && z < d + BODY); // prettier-ignore
  }
  /** The free cell next to a point. */
  private cell(x: number, z: number): number {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < this.free.length; i++) {
      if (!this.free[i]) continue;
      const d = (this.x(i) - x) ** 2 + (this.z(i) - z) ** 2;
      if (d < least) [least, best] = [d, i];
    }
    return best;
  }
  /** The free point next to one that may be inside of something. */
  nearest(x: number, z: number): [number, number] {
    if (this.open(x, z)) return [x, z];
    const i = this.cell(x, z);
    return [this.x(i), this.z(i)];
  }
  private clear(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
    for (let i = 0; i <= n; i++) if (!this.open(ax + ((bx - ax) * i) / n || ax, az + ((bz - az) * i) / n || az)) return false; // prettier-ignore
    return true;
  }
  /** Points to walk through, without the one where one stands. Empty when there is no way. */
  way(ax: number, az: number, bx: number, bz: number): [number, number][] {
    const to = this.nearest(bx, bz);
    if (this.clear(ax, az, to[0], to[1])) return [to];
    const { from, cost, free, wide } = this;
    from.fill(-1);
    cost.fill(Infinity);
    const start = this.cell(ax, az);
    const goal = this.cell(to[0], to[1]);
    const guess = (i: number): number => Math.hypot(this.x(i) - to[0], this.z(i) - to[1]);
    cost[start] = 0;
    const open = [start];
    while (open.length > 0) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (cost[open[i]!]! + guess(open[i]!) < cost[open[k]!]! + guess(open[k]!)) k = i; // prettier-ignore
      const i = open.splice(k, 1)[0]!;
      if (i === goal) break;
      const cx = i % wide;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dz * wide + dx;
          if (j === i || cx + dx < 0 || cx + dx >= wide || j < 0 || j >= free.length || !free[j]) continue; // prettier-ignore
          if (dx !== 0 && dz !== 0 && (!free[i + dx] || !free[i + dz * wide])) continue;
          const c = cost[i]! + Math.hypot(dx, dz) * CELL;
          if (c >= cost[j]!) continue;
          cost[j] = c;
          from[j] = i;
          if (!open.includes(j)) open.push(j);
        }
    }
    if (goal !== start && from[goal]! < 0) return [];
    const cells: [number, number][] = [to];
    for (let i = goal; i !== start && i >= 0; i = from[i]!) cells.unshift([this.x(i), this.z(i)]);
    // Straight on wherever one can see so far.
    const out: [number, number][] = [];
    let [x, z] = [ax, az];
    for (let i = 0; i < cells.length;) {
      let far = i;
      for (let k = cells.length - 1; k > i; k--)
        if (this.clear(x, z, cells[k]![0], cells[k]![1])) {
          far = k;
          break;
        }
      [x, z] = cells[far]!;
      out.push([x, z]);
      i = far + 1;
    }
    return out;
  }
  /** Where one stands to use something. */
  reach([x, , z, , rx, rz]: Spot3): [number, number] {
    return this.nearest(rx ?? x, rz ?? z + 0.9);
  }
}
