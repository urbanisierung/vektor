/**
 * The world's cells: six-sided columns in rows, every second row half a step to the right, and layers half a metre high. Metres: x to the
 * right, z towards the south, y up from the middle of the tide.
 */
export const WIDE = 160;
export const DEEP = 184;
export const HIGH = 56;
export const COLUMNS = WIDE * DEEP;
export const CELLS = COLUMNS * HIGH;
/** The layer whose floor is the sea's mean height. */
export const SEA = 20;
/** Metres of a layer. */
export const STEP = 0.5;
/** Metres between two rows. */
export const ROW = 0.8660254037844386;
/** From the middle of a cell to a corner. */
export const CORNER = 0.5773502691896258;
const LEFT = -(WIDE - 0.5) / 2;
const TOP = (-(DEEP - 1) * ROW) / 2;
/** Columns at the edge that nobody may touch: there is the open sea. */
export const RIM = 3;

export const columnOf = (q: number, r: number): number => r * WIDE + q;
export const cellOf = (column: number, layer: number): number => column * HIGH + layer;
export const rowOf = (column: number): number => Math.floor(column / WIDE);
export const xOf = (column: number): number => {
  const r = Math.floor(column / WIDE);
  return LEFT + (column - r * WIDE) + (r & 1) * 0.5;
};
export const zOf = (column: number): number => TOP + Math.floor(column / WIDE) * ROW;
/** Height of a layer's floor in metres. */
export const yOf = (layer: number): number => (layer - SEA) * STEP;
export const layerAt = (y: number): number => Math.floor(y / STEP + 1e-6) + SEA;

/** Sides 0 to 5 look to 0, 60, 120... degrees from +x towards +z. */
export const SIDE_X = [1, 0.5, -0.5, -1, -0.5, 0.5] as const;
export const SIDE_Z = [0, ROW, ROW, 0, -ROW, -ROW] as const;
const EVEN = [1, WIDE, WIDE - 1, -1, -WIDE - 1, -WIDE] as const;
const ODD = [1, WIDE + 1, WIDE, -1, -WIDE, -WIDE + 1] as const;
/** What to add to a column to get its six neighbours. */
export const around = (column: number): readonly number[] => (rowOf(column) & 1 ? ODD : EVEN);
/** The same for cells. */
const EVEN_CELLS = EVEN.map((o) => o * HIGH);
const ODD_CELLS = ODD.map((o) => o * HIGH);
export const aroundCell = (column: number): readonly number[] =>
  rowOf(column) & 1 ? ODD_CELLS : EVEN_CELLS;

/** Inside the edge, where one may build. */
export function inside(column: number): boolean {
  const r = rowOf(column);
  const q = column - r * WIDE;
  return q >= RIM && q < WIDE - RIM && r >= RIM && r < DEEP - RIM;
}
/** The column at a place; clamped to the world. */
export function columnAt(x: number, z: number): number {
  const v = (z - TOP) / ROW;
  const r0 = Math.min(DEEP - 1, Math.max(0, Math.floor(v)));
  let best = 0;
  let least = Infinity;
  for (let r = r0; r <= Math.min(DEEP - 1, r0 + 1); r++) {
    const q = Math.min(WIDE - 1, Math.max(0, Math.round(x - LEFT - (r & 1) * 0.5)));
    const dx = x - (LEFT + q + (r & 1) * 0.5);
    const dz = z - (TOP + r * ROW);
    const d = dx * dx + dz * dz;
    if (d < least) {
      least = d;
      best = r * WIDE + q;
    }
  }
  return best;
}
/** How far a place is outside of a column's six sides, negative inside; `out` gets the way out. */
export function outside(
  column: number,
  x: number,
  z: number,
  out: { x: number; z: number },
): number {
  const dx = x - xOf(column);
  const dz = z - zOf(column);
  let most = -Infinity;
  for (let k = 0; k < 6; k++) {
    const d = dx * SIDE_X[k]! + dz * SIDE_Z[k]! - 0.5;
    if (d > most) {
      most = d;
      out.x = SIDE_X[k]!;
      out.z = SIDE_Z[k]!;
    }
  }
  return most;
}
/** Columns whose steps from `column` are at most `radius`, the middle first, ring by ring. */
export function disc(column: number, radius: number): number[] {
  const out = [column];
  for (let r = 1; r <= radius; r++) out.push(...ring(column, r));
  return out;
}
export function ring(column: number, radius: number): number[] {
  const out: number[] = [];
  let at = column;
  for (let i = 0; i < radius; i++) at += around(at)[4]!;
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < radius; i++) {
      out.push(at);
      at += around(at)[k]!;
    }
  return out;
}
