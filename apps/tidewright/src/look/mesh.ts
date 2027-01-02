/** The surface of a piece of the islands: only faces that somebody could see, every cell a prism with worn edges. */
import { B, FULL } from "../core/blocks";
import { hash, noise } from "../core/chance";
import { around, cellOf, CELLS, COLUMNS, CORNER, DEEP, HIGH, SEA, STEP, WIDE, xOf, yOf, zOf } from "../core/grid"; // prettier-ignore
import { G, R, Shape, tileU, tileV } from "./kit";

/** Columns a side of a piece. */
export const PIECE = 16;
export const ACROSS = Math.ceil(WIDE / PIECE);
export const DOWN = Math.ceil(DEEP / PIECE);
export const pieceOf = (column: number): number =>
  Math.floor((column % WIDE) / PIECE) + ACROSS * Math.floor(Math.floor(column / WIDE) / PIECE);

/** Corner k lies between the sides k and k + 1. */
const CX = Array.from({ length: 6 }, (_, k) => Math.cos(((k + 0.5) * Math.PI) / 3));
const CZ = Array.from({ length: 6 }, (_, k) => Math.sin(((k + 0.5) * Math.PI) / 3));
const NX = Array.from({ length: 6 }, (_, k) => Math.cos((k * Math.PI) / 3));
const NZ = Array.from({ length: 6 }, (_, k) => Math.sin((k * Math.PI) / 3));
/** Normals of a side are turned a little towards its two ends. */
const PILLOW = 0.24;
const AX = NX.map((_, k) => Math.cos((k * Math.PI) / 3 - PILLOW));
const AZ = NX.map((_, k) => Math.sin((k * Math.PI) / 3 - PILLOW));
const BX = NX.map((_, k) => Math.cos((k * Math.PI) / 3 + PILLOW));
const BZ = NX.map((_, k) => Math.sin((k * Math.PI) / 3 + PILLOW));

/** Blocks that are painted from the sheet of earth; all others are of the sheet of stone. */
const EARTH = new Uint8Array(64);
for (const b of [B.turf, B.soil, B.sand, B.shingle, B.clay, B.polder, B.reef]) EARTH[b] = 1;
const FACES: Partial<Record<number, readonly [top: number, side: number]>> = {
  [B.shingle]: [G.shingle, G.shingle],
  [B.clay]: [G.clay, G.clay],
  [B.slate]: [R.slate, R.slate],
  [B.blackstone]: [R.black, R.black],
  [B.copperstone]: [R.copper, R.copper],
  [B.amberstone]: [R.amber, R.amber],
  [B.oldtile]: [R.old, R.old],
  [B.bedrock]: [R.deep, R.deep],
  [B.tower]: [R.tower, R.tower],
  [B.redtower]: [R.brick, R.brick],
  [B.whitetower]: [R.lime, R.lime],
  [B.plank]: [R.plank, R.plank],
  [B.dike]: [R.dike, R.dike],
  [B.brick]: [R.brick, R.brick],
  [B.thatch]: [R.thatch, R.thatch],
  [B.rooftile]: [R.roof, R.roof],
  [B.limewash]: [R.lime, R.lime],
};
function topTile(b: number, c: number, y: number): number {
  const luck = hash(c, y, 77);
  switch (b) {
    case B.turf: {
      const [x, z] = [xOf(c), zOf(c)];
      const k = noise(x / 9, z / 9, 5) + 0.35 * (luck - 0.5);
      return (
        G.turf + (y > SEA + 11 && k > 0.35 ? 1 : k < 0.36 ? 3 : k < 0.56 ? 0 : k < 0.72 ? 2 : 1)
      );
    }
    case B.soil:
      return G.soil + (luck > 0.5 ? 1 : 0);
    case B.sand:
      return y < SEA - 2 ? G.bed : G.sand + (luck > 0.5 ? 1 : 0);
    case B.polder:
      return G.polder + (luck > 0.6 ? 1 : 0);
    case B.reef:
      return G.reef + (noise(xOf(c) / 3, zOf(c) / 3, 9) > 0.5 ? 1 : 0);
    case B.palestone:
      return y >= SEA + 1 && luck > 0.45 ? R.lichen : R.pale + (luck > 0.25 ? 1 : 0);
    default:
      return FACES[b]?.[0] ?? 0;
  }
}
function sideTile(b: number, c: number, y: number, topped: boolean): number {
  switch (b) {
    case B.turf:
    case B.polder:
      return topped ? G.lip : G.soil;
    case B.palestone:
      return R.pale + (noise(xOf(c) / 7 + y / 2.5, zOf(c) / 7, 31) > 0.5 ? 1 : 0);
    case B.sand:
    case B.soil:
    case B.reef:
      return topTile(b, c, y);
    default:
      return FACES[b]?.[1] ?? 0;
  }
}

/**
 * Writes one piece: `earth` and `stone` get its faces. `dark`: per cell 0 (sees the sky) to 7. `rough`: without worn edges, for far away
 * and for phones.
 */
export function buildPiece(
  blocks: Uint8Array,
  dark: Uint8Array,
  piece: number,
  earth: Shape,
  stone: Shape,
  coarse: boolean,
): void {
  // prettier-ignore
  const q0 = (piece % ACROSS) * PIECE;
  const r0 = Math.floor(piece / ACROSS) * PIECE;
  const drops = [0, 0, 0, 0, 0, 0];
  for (let r = r0; r < Math.min(DEEP, r0 + PIECE); r++)
    for (let q = q0; q < Math.min(WIDE, q0 + PIECE); q++) {
      const c = r * WIDE + q;
      const o = cellOf(c, 0);
      const by = around(c);
      const x = xOf(c);
      const z = zOf(c);
      const rim = q === 0 || r === 0 || q === WIDE - 1 || r === DEEP - 1;
      for (let y = 1; y < HIGH; y++) {
        const b = blocks[o + y]!;
        if (!FULL[b]) continue;
        const above = y + 1 < HIGH && FULL[blocks[o + y + 1]!] !== 0;
        const shape = EARTH[b] ? earth : stone;
        const low = yOf(y);
        const high = low + STEP;
        let lower = 0;
        if (!rim)
          for (let k = 0; k < 6; k++) if (!FULL[blocks[o + by[k]! * HIGH + y]!]) lower |= 1 << k;
        if (!above && y + 1 < HIGH) {
          const sees = dark[o + y + 1]!;
          const tile = topTile(b, c, y);
          const turn = Math.floor(hash(c, y, 91) * 6);
          if (coarse) {
            const at = shape.vertices;
            for (let k = 0; k < 6; k++) {
              const t = (k + turn) % 6;
              drops[k] = 0;
              shape.vertex(x + CX[k]! * CORNER, high, z + CZ[k]! * CORNER, 0, 1, 0, tileU(tile, CX[t]! * CORNER, sees), tileV(tile, CZ[t]! * CORNER)); // prettier-ignore
            }
            for (let k = 1; k < 5; k++) shape.triangle(at, at + k + 1, at + k);
          } else {
            const at = shape.vertices;
            for (let k = 0; k < 6; k++) {
              const open = (lower >> k) & 1 || (lower >> ((k + 1) % 6)) & 1;
              const t = (k + turn) % 6;
              const inner = CORNER - (open ? 0.095 : 0.05);
              const drop = open ? 0.075 : 0.02;
              const lean = open ? 0.62 : 0.3;
              drops[k] = drop;
              shape.vertex(x + CX[k]! * inner, high, z + CZ[k]! * inner, 0, 1, 0, tileU(tile, CX[t]! * inner, sees), tileV(tile, CZ[t]! * inner)); // prettier-ignore
              const l = Math.sqrt(1 + lean * lean);
              shape.vertex(x + CX[k]! * CORNER, high - drop, z + CZ[k]! * CORNER, (CX[k]! * lean) / l, 1 / l, (CZ[k]! * lean) / l, tileU(tile, CX[t]! * CORNER, sees), tileV(tile, CZ[t]! * CORNER)); // prettier-ignore
            }
            for (let k = 1; k < 5; k++) shape.triangle(at, at + 2 * k + 2, at + 2 * k);
            for (let k = 0; k < 6; k++) {
              const n = (k + 1) % 6;
              shape.quad(at + 2 * k, at + 2 * n, at + 2 * n + 1, at + 2 * k + 1);
            }
          }
        } else drops.fill(0);
        if (lower) {
          const tile = sideTile(b, c, y, !above);
          // What stands lower beside it is worn away a little at its edge: this side goes on behind it.
          for (let k = 0; k < 6; k++) {
            if (!((lower >> k) & 1)) continue;
            const sees = dark[o + by[k]! * HIGH + y]!;
            const a = (k + 5) % 6;
            const [ax, az, bx, bz] = [x + CX[a]! * CORNER, z + CZ[a]! * CORNER, x + CX[k]! * CORNER, z + CZ[k]! * CORNER]; // prettier-ignore
            const foot = FULL[blocks[o + by[k]! * HIGH + y - 1]!] ? low - 0.085 : low;
            const wind = tile === G.lip ? 0 : (hash(c * 6 + k, y, 93) - 0.5) * 0.24;
            const u0 = tileU(tile, wind + 0.27, sees);
            const u1 = tileU(tile, wind - 0.27, sees);
            const [topA, topB] = [high - drops[a]!, high - drops[k]!];
            const s = shape.vertices;
            if (coarse) {
              shape.vertex(ax, foot, az, NX[k]!, 0, NZ[k]!, u0, tileV(tile, -0.25));
              shape.vertex(bx, foot, bz, NX[k]!, 0, NZ[k]!, u1, tileV(tile, -0.25));
              shape.vertex(ax, topA, az, NX[k]!, 0, NZ[k]!, u0, tileV(tile, 0.25));
              shape.vertex(bx, topB, bz, NX[k]!, 0, NZ[k]!, u1, tileV(tile, 0.25));
              shape.quad(s + 1, s, s + 2, s + 3);
              continue;
            }
            const row = (ya: number, yb: number, v: number, lean: number): void => {
              const f = Math.sqrt(1 - lean * lean);
              shape.vertex(ax, ya, az, AX[k]! * f, lean, AZ[k]! * f, u0, tileV(tile, v));
              shape.vertex(bx, yb, bz, BX[k]! * f, lean, BZ[k]! * f, u1, tileV(tile, v));
            };
            row(foot, foot, -0.25, -0.42);
            row(low + 0.05, low + 0.05, -0.2, 0);
            row(high - 0.11, high - 0.11, 0.17, 0);
            row(topA, topB, 0.25, 0.42);
            for (let i = 0; i < 3; i++) shape.quad(s + 2 * i + 1, s + 2 * i, s + 2 * i + 2, s + 2 * i + 3); // prettier-ignore
          }
        }
        if (y > 1 && !FULL[blocks[o + y - 1]!]) {
          const sees = dark[o + y - 1]!;
          const tile = sideTile(b, c, y, false);
          const at = shape.vertices;
          for (let k = 0; k < 6; k++) shape.vertex(x + CX[k]! * CORNER, low, z + CZ[k]! * CORNER, 0, -1, 0, tileU(tile, CX[k]! * CORNER, sees), tileV(tile, CZ[k]! * CORNER)); // prettier-ignore
          for (let k = 1; k < 5; k++) shape.triangle(at, at + k, at + k + 1);
        }
      }
    }
}

/** How little of the sky the open cells see: 0 under the open sky, one more for every step from there, 7 at most. */
export class Shade {
  readonly dark = new Uint8Array(CELLS).fill(7);
  private readonly queue = new Int32Array(CELLS);
  constructor(private readonly blocks: Uint8Array) {}
  /** Works all of it out. */
  all(): void {
    this.dark.fill(7);
    let tail = 0;
    for (let c = 0; c < COLUMNS; c++) tail = this.open(c, tail);
    this.spread(tail);
  }
  private open(c: number, tail: number): number {
    const o = cellOf(c, 0);
    for (let y = HIGH - 1; y >= 0 && !FULL[this.blocks[o + y]!]; y--) {
      this.dark[o + y] = 0;
      this.queue[tail++] = o + y;
    }
    return tail;
  }
  private spread(tail: number): void {
    const { dark, blocks, queue } = this;
    for (let head = 0; head < tail; head++) {
      const cell = queue[head]!;
      const next = dark[cell]! + 1;
      if (next >= 7) continue;
      const by = around(Math.floor(cell / HIGH));
      const y = cell % HIGH;
      for (let k = -2; k < 6; k++) {
        if (k === -2 ? y + 1 >= HIGH : k === -1 && y === 0) continue;
        const n = k === -2 ? cell + 1 : k === -1 ? cell - 1 : cell + by[k]! * HIGH;
        if (n < 0 || n >= CELLS || dark[n]! <= next || FULL[blocks[n]!]) continue;
        dark[n] = next;
        queue[tail++] = n;
      }
    }
  }
  /** After a change in `column`: works its surroundings out anew. `each` hears of every column whose cells look different. */
  around(columns: readonly number[], each: (column: number) => void): void {
    const { dark, blocks, queue } = this;
    const before = columns.map((c) => dark.slice(cellOf(c, 0), cellOf(c, HIGH)));
    const mine = new Set(columns);
    for (const c of columns) dark.fill(7, cellOf(c, 0), cellOf(c, HIGH));
    let tail = 0;
    for (const c of columns) {
      tail = this.open(c, tail);
      // What comes in from outside of the piece.
      for (const o of around(c)) {
        const n = c + o;
        if (n < 0 || n >= COLUMNS || mine.has(n)) continue;
        for (let y = 0; y < HIGH; y++) if (!FULL[blocks[cellOf(n, y)]!] && dark[cellOf(n, y)]! < 6) queue[tail++] = cellOf(n, y); // prettier-ignore
      }
    }
    // The nearest to the sky first.
    queue.subarray(0, tail).sort((a, b) => dark[a]! - dark[b]!);
    this.spread(tail);
    for (const [i, c] of columns.entries()) {
      const was = before[i]!;
      const o = cellOf(c, 0);
      for (let y = 0; y < HIGH; y++)
        if (was[y] !== dark[o + y]) {
          each(c);
          break;
        }
    }
  }
}
