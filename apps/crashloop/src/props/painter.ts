/** Paints the sheets of a plan on canvases, in this thread. */
import type { Brush } from "./plan";
import { seeded } from "./random";

export type Painted = OffscreenCanvas | ImageBitmap;
export interface Painter {
  /** `done` gets the picture, good until it returns. */
  (
    index: number,
    width: number,
    height: number,
    time: number,
    done: (source: Painted) => void,
  ): void;
  /** Whether it answers at once and so takes its time from the frame. */
  here?: boolean;
}

const CANVASES = 4;

/** Canvases by size, so that screens that repaint do not make new ones. */
function createCanvases(make: (width: number, height: number) => OffscreenCanvas) {
  const kept: OffscreenCanvas[] = [];
  return (width: number, height: number): OffscreenCanvas => {
    let index = kept.findIndex((c) => c.width === width && c.height === height);
    let canvas = kept[index];
    if (!canvas) {
      index = kept.length < CANVASES ? -1 : 0;
      canvas = index < 0 ? make(width, height) : kept[index]!;
      [canvas.width, canvas.height] = [width, height];
    }
    if (index >= 0) kept.splice(index, 1);
    kept.push(canvas);
    return canvas;
  };
}

export function createPainter(
  brushes: readonly Brush[],
  make: (width: number, height: number) => OffscreenCanvas = (w, h) => new OffscreenCanvas(w, h),
): Painter & { here: true } {
  const canvasOf = createCanvases(make);
  const paint: Painter = (index, width, height, time, done) => {
    const { drawing, seed } = brushes[index]!;
    const canvas = canvasOf(width, height);
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    c.reset();
    c.scale(width / drawing.width, height / drawing.height);
    drawing.paint(c, seeded(seed), time);
    done(canvas);
  };
  return Object.assign(paint, { here: true as const });
}
