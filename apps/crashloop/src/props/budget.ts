/**
 * How the drawings share the engine's picture pages. Every one keeps a thumbnail for as long as the
 * page lives; what is left goes to the few sharp ones near the eye.
 */
import type { Tier } from "@vektor/engine";
import type { Drawing } from "./types";

const PAGE = 2048;
/** As the engine's pictures have it: pages per tier, cells, and a gutter around each picture. */
const PAGES: Readonly<Record<Tier, number>> = { low: 1, medium: 2, high: 3, ultra: 4 };
const CELL = 16;
const GUTTER = 4;
const THUMBNAIL_SHARE = 0.55;
/** For pictures that are not props: seven terminal screens and the binders. */
const OTHERS = 1.4e6;
/** A full atlas halves what comes next, so leave some air between the pieces. */
const FILL = 0.85;
/** One sharp picture never takes more: two have to fit, and a page has to hold it. */
const LARGEST = 1.5e6;
const SHARP_SIDE = 1900;
const THUMBNAIL_SIDE = 1016;
export const DENSITY = 2.4;

export interface Size {
  width: number;
  height: number;
}

/** Texels that a picture takes from the pages. */
export const cellsOf = ({ width, height }: Size): number =>
  Math.ceil((width + 2 * GUTTER) / CELL) * Math.ceil((height + 2 * GUTTER) / CELL) * CELL * CELL;

/** A side that fills its cells exactly together with the gutter. */
const side = (pixels: number, round: (n: number) => number): number =>
  Math.max(1, round((pixels + 2 * GUTTER) / CELL)) * CELL - 2 * GUTTER;

export const thumbnailSize = ({ width, height }: Drawing, density: number): Size => ({
  width: side(width * density, Math.round),
  height: side(height * density, Math.round),
});

/** As sharp as the drawing asks for, within a picture that takes at most `texels`. */
export function sharpSize(drawing: Drawing, texels = LARGEST): Size {
  const { width, height } = drawing;
  let density = Math.min(drawing.density ?? DENSITY, SHARP_SIDE / Math.max(width, height));
  for (;;) {
    const size = {
      width: side(width * density, Math.floor),
      height: side(height * density, Math.floor),
    };
    // Cells are rounded up, so a little less than the share may be what fits.
    if (cellsOf(size) <= texels || size.width + size.height <= 2 * (CELL - 2 * GUTTER)) return size;
    density *= 0.97;
  }
}

/** Small things are read from as far as big ones, so their thumbnails are finer. */
function best({ width, height, density = DENSITY }: Drawing): number {
  const longer = Math.max(width, height);
  const t = Math.min(1, Math.max(0, (longer - 100) / 200));
  return Math.min(1.6 - 0.95 * t, density, THUMBNAIL_SIDE / longer);
}

export interface Budget {
  /** Pixels per millimetre of each drawing's thumbnail. */
  thumbnails: number[];
  /** Texels for all sharp pictures together, gutters included. */
  sharp: number;
  /** Texels for any one of them. */
  largest: number;
}

export function budgetFor(tier: Tier, drawings: readonly Drawing[]): Budget {
  const total = PAGES[tier] * PAGE * PAGE;
  const wanted = drawings.map(best);
  const cost = (k: number): number =>
    drawings.reduce((sum, d, i) => sum + cellsOf(thumbnailSize(d, wanted[i]! * k)), 0);
  let k = 1;
  if (cost(k) > total * THUMBNAIL_SHARE) {
    let [low, high] = [0, 1];
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      if (cost(middle) > total * THUMBNAIL_SHARE) high = middle;
      else low = middle;
    }
    k = low;
  }
  const sharp = Math.max(0, (total - OTHERS - cost(k)) * FILL);
  return { thumbnails: wanted.map((d) => d * k), sharp, largest: Math.min(LARGEST, sharp / 2) };
}
