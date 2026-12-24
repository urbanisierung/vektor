/** Where the fine shadows of a pitch lie: a map per caster and light, and which casters matter where. See floods.wgsl. */

/** Cells of CELL_METRES around the origin; floods.wgsl has a copy. */
export const CELLS = [88, 64] as const;
export const CELL_METRES = 1.5;
/** Shadows at a low sun end here, metres along the ground. */
const LONGEST = 24;
/** Room for soft edges. */
const SOFT = 0.35;

/** Unit vectors right, up, towards the light, of a map that looks along the light. */
export function lightBasis(out: Float32Array, x: number, y: number, z: number): void {
  const length = Math.hypot(x, y, z) || 1;
  const [fx, fy, fz] = [x / length, y / length, z / length];
  // right = helper x f, helper is y, or x straight below the light.
  let rx = fz;
  let ry = 0;
  let rz = -fx;
  if (Math.abs(fy) > 0.999) {
    rx = 0;
    ry = -fz;
    rz = fy;
  }
  const r = Math.hypot(rx, ry, rz);
  rx /= r;
  ry /= r;
  rz /= r;
  out[0] = rx;
  out[1] = ry;
  out[2] = rz;
  out[3] = fy * rz - fz * ry;
  out[4] = fz * rx - fx * rz;
  out[5] = fx * ry - fy * rx;
  out[6] = fx;
  out[7] = fy;
  out[8] = fz;
}

/** Three rows at `at` that take a place in the world to the map of the ball `x, y, z, r`: across, up, towards the light, -1..1 each. */
export function tileRows(
  out: Float32Array,
  at: number,
  basis: Float32Array,
  x: number,
  y: number,
  z: number,
  r: number,
): void {
  for (let row = 0; row < 3; row++) {
    const o = at + row * 4;
    const [a, b, c] = [basis[row * 3]! / r, basis[row * 3 + 1]! / r, basis[row * 3 + 2]! / r];
    out[o] = a;
    out[o + 1] = b;
    out[o + 2] = c;
    out[o + 3] = -(a * x + b * y + c * z);
  }
}

/** Sets `bit` in every cell where the ball `x, y, z, r` may shade something on the pitch, for light from `l` (unit). */
export function markCells(
  cells: Uint32Array,
  bit: number,
  x: number,
  y: number,
  z: number,
  r: number,
  lx: number,
  ly: number,
  lz: number,
): void {
  const flat = Math.hypot(lx, lz);
  const down = Math.max(0, y + r);
  const length = Math.min(LONGEST, ly > 1e-3 ? (down * flat) / ly : LONGEST);
  const dx = flat > 1e-4 ? -lx / flat : 0;
  const dz = flat > 1e-4 ? -lz / flat : 0;
  const reach = r + SOFT + CELL_METRES * Math.SQRT1_2;
  const [w, h] = CELLS;
  const toCell = (v: number, n: number): number => Math.floor(v / CELL_METRES + n / 2);
  const ex = x + dx * length;
  const ez = z + dz * length;
  const x0 = Math.max(0, toCell(Math.min(x, ex) - reach, w));
  const x1 = Math.min(w - 1, toCell(Math.max(x, ex) + reach, w));
  const z0 = Math.max(0, toCell(Math.min(z, ez) - reach, h));
  const z1 = Math.min(h - 1, toCell(Math.max(z, ez) + reach, h));
  for (let j = z0; j <= z1; j++) {
    const pz = (j + 0.5 - h / 2) * CELL_METRES - z;
    for (let i = x0; i <= x1; i++) {
      const px = (i + 0.5 - w / 2) * CELL_METRES - x;
      const t = Math.min(length, Math.max(0, px * dx + pz * dz));
      const [ax, az] = [px - dx * t, pz - dz * t];
      if (ax * ax + az * az <= reach * reach) cells[j * w + i]! |= bit;
    }
  }
}

/** The fewest tiles a side that hold `count` of them. */
export const tilesFor = (count: number): number => Math.max(1, Math.ceil(Math.sqrt(count)));
