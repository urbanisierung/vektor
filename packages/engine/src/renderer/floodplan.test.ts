import { describe, expect, it } from "vite-plus/test";
import { CELL_METRES, CELLS, lightBasis, markCells, tileRows, tilesFor } from "./floodplan";

const cellAt = (x: number, z: number): number =>
  Math.floor(x / CELL_METRES + CELLS[0] / 2) +
  CELLS[0] * Math.floor(z / CELL_METRES + CELLS[1] / 2);

describe("fine shadows on a pitch", () => {
  it("has a right-handed basis that looks at the light", () => {
    const b = new Float32Array(9);
    for (const l of [
      [0.6, 0.5, -0.2],
      [0, 1, 0],
      [-1, 0.1, 0],
    ] as const) {
      lightBasis(b, l[0], l[1], l[2]);
      const n = Math.hypot(...l);
      const cross = [
        b[1]! * b[5]! - b[2]! * b[4]!,
        b[2]! * b[3]! - b[0]! * b[5]!,
        b[0]! * b[4]! - b[1]! * b[3]!,
      ];
      for (let i = 0; i < 3; i++) {
        expect(b[6 + i]).toBeCloseTo(l[i]! / n, 5);
        expect(cross[i]).toBeCloseTo(l[i]! / n, 5);
      }
      expect(Math.hypot(b[0]!, b[1]!, b[2]!)).toBeCloseTo(1, 5);
    }
  });

  it("puts the middle of a ball in the middle of its map and its edge on the edge", () => {
    const b = new Float32Array(9);
    lightBasis(b, 0.6, 0.5, -0.2);
    const rows = new Float32Array(12);
    tileRows(rows, 0, b, 3, 1, -7, 1.2);
    const at = (row: number, p: readonly number[]): number =>
      rows[row * 4]! * p[0]! +
      rows[row * 4 + 1]! * p[1]! +
      rows[row * 4 + 2]! * p[2]! +
      rows[row * 4 + 3]!;
    for (let row = 0; row < 3; row++) {
      expect(at(row, [3, 1, -7])).toBeCloseTo(0, 4);
      const o = row * 3;
      expect(at(row, [3 + 1.2 * b[o]!, 1 + 1.2 * b[o + 1]!, -7 + 1.2 * b[o + 2]!])).toBeCloseTo(
        1,
        4,
      );
    }
  });

  it("marks where a shadow falls, away from the light, and nothing on the other side", () => {
    const cells = new Uint32Array(CELLS[0] * CELLS[1]);
    // 30 degrees up, from +x: two metres throw some three and a half.
    markCells(cells, 4, 10, 1, 5, 1.1, Math.cos(Math.PI / 6), 0.5, 0);
    expect(cells[cellAt(10, 5)]).toBe(4);
    expect(cells[cellAt(6.6, 5)]).toBe(4);
    expect(cells[cellAt(15.5, 5)]).toBe(0);
    expect(cells[cellAt(8, 10)]).toBe(0);
    markCells(cells, 1, 10, 1, 5, 1.1, 0, 1, 0);
    expect(cells[cellAt(10, 5)]).toBe(5);
  });

  it("covers every point that a ball really shades", () => {
    const cells = new Uint32Array(CELLS[0] * CELLS[1]);
    const l = [0.5, 0.35, Math.sqrt(1 - 0.25 - 0.1225)] as const;
    markCells(cells, 1, -20, 1, 12, 1.2, ...l);
    for (let i = 0; i < 400; i++) {
      // A point of the ball, followed away from the light down to the ground.
      const [a, h] = [i * 2.4, (i % 20) / 10 - 1];
      const s = Math.sqrt(1 - h * h) * 1.2;
      const y = 1 + h * 1.2;
      if (y < 0) continue;
      const t = y / l[1];
      const x = -20 + Math.cos(a) * s - l[0] * t;
      const z = 12 + Math.sin(a) * s - l[2] * t;
      expect(cells[cellAt(x, z)]).toBe(1);
    }
  });

  it("stays inside at the edge of the world", () => {
    const cells = new Uint32Array(CELLS[0] * CELLS[1]);
    markCells(cells, 1, 500, 1, 500, 1.2, 0.7, 0.3, 0.6);
    expect(cells.every((c) => c === 0)).toBe(true);
  });

  it("finds room for all maps", () => {
    expect(tilesFor(160)).toBe(13);
    expect(tilesFor(32)).toBe(6);
  });
});
