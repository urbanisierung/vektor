/** The grass of one garden: nine patches a cell, long or mown, laid in stripes, parted by whoever rides through. */
import type { World } from "../core/world";
import { isLawn } from "../core/maze";
import { type Held, type Kit, luck, Model } from "./kit";
import { stubble, tuft } from "./leaves";
import { CELL, type Lie } from "./lie";
import type { Palette } from "./palette";

const SHAPES = 3;
/** Yaw of the four ways. */
const YAW = [Math.PI / 2, 0, -Math.PI / 2, Math.PI] as const;
/** Who parts it: x, z, reach and strength, four numbers each. */
export const PRESSERS = 14;

export class Grass {
  private readonly held: Held;
  private readonly count: number;
  /** Per patch: the cell, its place, and how long it stands (0..1). */
  private readonly cell: Uint16Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly slope: Float32Array;
  private readonly turn: Float32Array;
  private readonly tall: Float32Array;
  /** Column and row in the cell, for the stripes. */
  private readonly col: Int8Array;
  private readonly row: Int8Array;
  /** Bent by now, x and z. */
  private readonly bx: Float32Array;
  private readonly bz: Float32Array;
  readonly pressers = new Float32Array(PRESSERS * 4);
  pressing = 0;
  /** Of flowers that still stand. */
  private flowers: Held | null = null;
  private readonly flowerCells: number[] = [];

  constructor(
    kit: Kit,
    private readonly world: World,
    private readonly lie: Lie,
    look: Palette,
  ) {
    const { maze } = world;
    const per = kit.lean ? 2 : 3;
    const cells = Array.from({ length: world.cells }, (_, c) => c).filter((c) => isLawn(maze, c));
    const n = (this.count = cells.length * per * per);
    this.cell = new Uint16Array(n);
    [this.px, this.py, this.pz, this.slope, this.turn, this.tall, this.bx, this.bz] = Array.from({ length: 8 }, () => new Float32Array(n)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array]; // prettier-ignore
    this.col = new Int8Array(n);
    this.row = new Int8Array(n);
    const r = luck(5);
    let i = 0;
    for (const c of cells)
      for (let k = 0; k < per * per; k++, i++) {
        const [ix, iy] = [k % per, Math.floor(k / per)];
        const [cx, cy] = [(c % maze.w) + (ix + 0.5) / per - 0.5, Math.floor(c / maze.w) + (iy + 0.5) / per - 0.5]; // prettier-ignore
        this.cell[i] = c;
        this.col[i] = ix;
        this.row[i] = iy;
        this.px[i] = lie.x(cx);
        this.pz[i] = lie.z(cy);
        this.py[i] = lie.y(cx, cy);
        this.slope[i] = (lie.y(cx, cy + 0.12) - lie.y(cx, cy - 0.12)) / (0.24 * CELL);
        this.turn[i] = Math.floor(r(0, 4));
        this.tall[i] = world.long[c]!;
      }
    const side = CELL / per;
    // Long, light and dark: three lists of matrices behind each other.
    this.held = kit.hold(n * 3);
    const shapes = kit.lean ? 2 : SHAPES;
    for (let s = 0; s < shapes; s++) {
      const mine = Array.from({ length: n }, (_, k) => k).filter((k) => (k * 7 + (k >> 3)) % shapes === s); // prettier-ignore
      const add = (model: Model, from: number): void => {
        const ids = Uint32Array.from(mine, (k) => k + from * n);
        for (const [material, data] of model.each()) kit.batch(kit.mesh(data), material, this.held, ids, false); // prettier-ignore
      };
      const long = new Model();
      const wide = side * side;
      tuft(long.soup(kit.blade(look.long, { sway: 5 })), side, Math.round(wide * (kit.lean ? 44 : 92)), 11 + s); // prettier-ignore
      add(long, 0);
      for (const [tone, from] of [
        [look.light, 1],
        [look.dark, 2],
      ] as const) {
        // prettier-ignore
        const short = new Model();
        stubble(
          short.soup(kit.blade(tone)),
          side,
          Math.round(wide * (kit.lean ? 90 : 190)),
          31 + s,
        );
        add(short, from);
      }
    }
    // Flowers above the long grass of their cells.
    for (const c of cells) if (maze.flowers[c]) this.flowerCells.push(c);
    if (this.flowerCells.length > 0) {
      const m = this.flowerCells.length * per * per;
      this.flowers = kit.hold(m);
      const model = new Model();
      bloom(kit, model, side, look);
      const ids = Uint32Array.from({ length: m }, (_, k) => k);
      for (const [material, data] of model.each()) kit.batch(kit.mesh(data), material, this.flowers, ids, false); // prettier-ignore
    }
  }
  private write(
    m: Float32Array,
    slot: number,
    i: number,
    high: number,
    yaw: number,
    bx: number,
    bz: number,
  ): void {
    // prettier-ignore
    const o = slot * 16;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const slope = this.slope[i]!;
    m[o] = c;
    m[o + 1] = -s * slope;
    m[o + 2] = -s;
    m[o + 4] = bx;
    m[o + 5] = high;
    m[o + 6] = bz;
    m[o + 8] = s;
    m[o + 9] = c * slope;
    m[o + 10] = c;
    m[o + 12] = this.px[i]!;
    m[o + 13] = this.py[i]!;
    m[o + 14] = this.pz[i]!;
    m[o + 15] = 1;
  }
  /** `cutters`: x, z and radius of blades that are down; what they reach falls at once. */
  update(dt: number, cutters: readonly { x: number; z: number; r: number }[]): void {
    const { world, count, held, tall, pressers } = this;
    const m = held.matrices;
    const grow = dt * 0.55;
    const ease = 1 - Math.exp(-9 * dt);
    let flower = -1;
    const flowers = this.flowers?.matrices;
    for (let i = 0; i < count; i++) {
      const c = this.cell[i]!;
      const x = this.px[i]!;
      const z = this.pz[i]!;
      const long = Boolean(world.long[c]);
      let t = tall[i]!;
      if (!long) t = t > 0.02 ? Math.max(0, t - dt * 9) : 0;
      else t = Math.min(1, t + grow);
      for (const k of cutters) {
        const dx = x - k.x;
        const dz = z - k.z;
        if (dx * dx + dz * dz < k.r * k.r && t > 0.12) t = 0;
      }
      tall[i] = t;
      let wx = 0;
      let wz = 0;
      if (t > 0.05)
        for (let p = 0; p < this.pressing; p++) {
          const o = p * 4;
          const dx = x - pressers[o]!;
          const dz = z - pressers[o + 1]!;
          const reach = pressers[o + 2]!;
          const d2 = dx * dx + dz * dz;
          if (d2 > reach * reach) continue;
          const d = Math.sqrt(d2) + 0.05;
          const k = (1 - d / (reach + 0.05)) * pressers[o + 3]!;
          wx += (dx / d) * k;
          wz += (dz / d) * k;
        }
      this.bx[i] = this.bx[i]! + (wx - this.bx[i]!) * ease;
      this.bz[i] = this.bz[i]! + (wz - this.bz[i]!) * ease;
      const bx = this.bx[i]!;
      const bz = this.bz[i]!;
      if (t > 0.02) {
        const low = 1 - Math.min(0.62, 0.55 * (bx * bx + bz * bz));
        this.write(m, i, i, (0.2 + 0.8 * t) * low, (this.turn[i]! * Math.PI) / 2, bx, bz);
      } else m.fill(0, i * 16, i * 16 + 16);
      // What is mown lies in stripes along the way it was mown.
      const laid = world.laid[c]!;
      const across = laid === 1 || laid === 3 || laid < 0 ? this.col[i]! : this.row[i]!;
      const far = laid === 0 || laid === 3;
      const light = laid < 0 ? false : (across % 2 === 0) === far;
      const yaw = laid < 0 ? this.turn[i]! * 1.57 : YAW[laid]! + (light === far ? 0 : Math.PI); // prettier-ignore
      const [on, off] = light ? [count + i, count * 2 + i] : [count * 2 + i, count + i];
      if (t < 0.6) this.write(m, on, i, 1, yaw, 0, 0);
      else m.fill(0, on * 16, on * 16 + 16);
      m.fill(0, off * 16, off * 16 + 16);
      if (flowers && world.maze.flowers[c]) {
        flower++;
        if (t > 0.3)
          this.write(flowers, flower, i, t * (1 - Math.min(0.5, bx * bx + bz * bz)), (this.turn[i]! * Math.PI) / 2, bx, bz); // prettier-ignore
        else flowers.fill(0, flower * 16, flower * 16 + 16);
      }
    }
    held.write();
    this.flowers?.write();
  }
  /** Everything stands as the rules say, at once. */
  settle(): void {
    for (let i = 0; i < this.count; i++) this.tall[i] = this.world.long[this.cell[i]!]!;
  }
}
/** Heads of flowers on stalks, a little higher than the grass. */
function bloom(kit: Kit, model: Model, side: number, look: Palette): void {
  const r = luck(77);
  const n = Math.round(side * side * (kit.lean ? 14 : 26));
  const petal = model.soup(kit.material({ baseColor: look.petal, roughness: 0.7, translucency: 0.4, emissive: look.petal.map((v) => v * 0.035) as [number, number, number] })); // prettier-ignore
  const heart = model.flat(kit.plain(0xf0b428, 0.7));
  for (let k = 0; k < n; k++) {
    const [x, z] = [r(-0.5, 0.5) * side, r(-0.5, 0.5) * side];
    const y = r(0.84, 1.08);
    const size = r(0.075, 0.115);
    const [tx, tz] = [r(-0.35, 0.35), r(-0.1, 0.5)];
    const petals = 8;
    const mid = petal.vertex(x, y, z, tx, 1, tz, 0.5, 0);
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2 + r(0, 0.2);
      const at = (b: number, s: number): number => {
        const [dx, dz] = [Math.cos(b) * s, Math.sin(b) * s];
        return petal.vertex(x + dx, y - dx * tx - dz * tz + s * 0.12, z + dz, tx + dx * 2, 1, tz + dz * 2, 0.5, 1); // prettier-ignore
      };
      const [b, c, d] = [at(a - 0.27, size * 0.8), at(a, size), at(a + 0.27, size * 0.8)];
      petal.tri(mid, c, b);
      petal.tri(mid, d, c);
    }
    heart.lathe([[y + 0.028, 0.001], [y + 0.012, size * 0.3], [y - 0.01, size * 0.32]], 6, [x, 0, z], "y"); // prettier-ignore
  }
}
