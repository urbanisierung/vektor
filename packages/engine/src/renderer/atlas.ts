/** Places rectangles on square pages. Positions and sizes are multiples of `cell`. */
export interface Rect {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createAtlas(size: number, cell: number, maxPages: number) {
  const side = size / cell;
  /** One byte per cell: taken or not. */
  const pages: Uint8Array[] = [];

  const find = (cells: Uint8Array, w: number, h: number): number => {
    for (let y = 0; y + h <= side; y++) {
      next: for (let x = 0; x + w <= side; x++) {
        for (let row = y; row < y + h; row++) {
          for (let i = x + w - 1; i >= x; i--) {
            if (cells[row * side + i] === 0) continue;
            x = i; // nothing fits before the cell in the way
            continue next;
          }
        }
        return y * side + x;
      }
    }
    return -1;
  };
  const mark = (r: Rect, value: 0 | 1): void => {
    const cells = pages[r.page]!;
    for (let y = r.y / cell; y < (r.y + r.height) / cell; y++) {
      const at = y * side + r.x / cell;
      cells.fill(value, at, at + r.width / cell);
    }
  };

  return {
    /** Pages in use so far. */
    get pages(): number {
      return pages.length;
    },
    /** Null when there is no room left. */
    alloc(width: number, height: number): Rect | null {
      const [w, h] = [Math.ceil(width / cell), Math.ceil(height / cell)];
      if (w > side || h > side) return null;
      for (let page = 0; page < maxPages; page++) {
        const cells = (pages[page] ??= new Uint8Array(side * side));
        const at = find(cells, w, h);
        if (at < 0) continue;
        const x = (at % side) * cell;
        const y = Math.floor(at / side) * cell;
        const rect = { page, x, y, width: w * cell, height: h * cell };
        mark(rect, 1);
        return rect;
      }
      return null;
    },
    free: (rect: Rect): void => mark(rect, 0),
  };
}
