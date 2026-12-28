/**
 * The closer look in the resolution of the museum's own files. Only the part in view is made, as large as the screen
 * shows it: put together from tiles on canvases, and laid over the picture that hangs there.
 */
import type { Engine, MaterialId, Picture, PictureDetail, Tier } from "@vektor/engine";
import FINE from "./fine.json";
import { type Sheet, SHEETS } from "./sizes";

/** What a phone has for the sharp work and its detail together, and how much of the rest pieces can fill. */
const PHONE = 4 * 1024 * 1024;
const FILLED = 0.42;
/** Beside the tall panels of a folding screen. */
const SCREENS = 0.28;
/** Side of the tiles in `art/fine`, as in scripts/assets/fine.py. */
export const TILE = 1024;
/** Texels that the part in view may take. */
const BUDGET = { phone: 0.95e6, low: 2e6, medium: 4e6, high: 6e6, ultra: 8e6 } as const;
/** Longest side of a piece: with its edges a part of a page that leaves no gaps, also of a phone's small page. */
const PIECE = { phone: 504, low: 504, medium: 1016, high: 1016, ultra: 1016 } as const;
/** As many as the engine takes. */
const MOST = 16;
/** How much more than the view is made, so that a small step to the side finds it there. */
const MARGIN = 1.15;
/** Seconds without movement before it is made, and the longest wait while there is some. */
const STILL = 0.12;
const LONGEST = 0.5;

export type Window = readonly [u0: number, v0: number, u1: number, v1: number];
/** What is wanted: a part of a work, and how many pixels of the screen its whole width would take. */
export interface View {
  id: string;
  window: [u0: number, v0: number, u1: number, v1: number];
  pixels: number;
}

/** The files that a work can be made of. */
export interface Source {
  /** Of the whole work. */
  size: readonly [number, number];
  tile: readonly [number, number];
  url: (col: number, row: number) => string;
}
export interface Piece {
  /** Which of the work's materials, and the part of its uv. */
  material: number;
  window: Window;
  /** Place in the whole work, in texels of the plan. */
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Plan {
  source: Source;
  /** Of the whole work, in texels. */
  size: readonly [number, number];
  /** The part that the pieces cover. */
  window: Window;
  pieces: Piece[];
}

export const finest = (id: string): number =>
  (FINE as unknown as Record<string, readonly [number, number]>)[id]?.[0] ??
  (SHEETS[id] ? SHEETS[id].sharp[0] * SHEETS[id].grid[0] : 0);

export function sources(id: string): Source[] {
  const { sharp, grid } = SHEETS[id]!;
  const fine = (FINE as unknown as Record<string, readonly [number, number]>)[id];
  return [
    {
      size: [sharp[0] * grid[0], sharp[1] * grid[1]],
      tile: sharp,
      url: (col, row) => `./art/${id}-${row * grid[0] + col}.avif`,
    },
    ...(fine
      ? [
          {
            size: fine,
            tile: [TILE, TILE] as const,
            url: (col: number, row: number) => `./art/fine/${id}-${col}-${row}.avif`,
          },
        ]
      : []),
  ];
}

export interface Limits {
  /** Texels of all pieces, and the longest side of one. */
  budget: number;
  piece: number;
  /** Width of what is there anyway, in texels. */
  kept: number;
  /** Pieces also begin where the work's own tiles do. */
  grid: Sheet["grid"];
}

/** What the engine has room for beside a work. */
export function limitsOf(id: string, tier: Tier, lean: boolean): Limits {
  const { sharp, grid } = SHEETS[id]!;
  const k = lean ? 0.5 : 1;
  const [kept, high] = [sharp[0] * grid[0] * k, sharp[1] * grid[1] * k];
  // The folding screens and the canyon take two pages themselves.
  const rest = (PHONE - kept * high) * (grid[0] > 2 ? SCREENS : FILLED);
  const budget = tier === "phone" ? Math.min(BUDGET.phone, rest) : BUDGET[tier];
  return { budget, piece: PIECE[tier], kept, grid };
}

/** Where pieces begin: at each of the work's own tiles, and often enough in between. */
const cuts = (a: number, b: number, whole: number, tiles: number, most: number): number[] => {
  const out: number[] = [];
  for (let t = 0; t < tiles; t++) {
    const from = Math.max(a, Math.round((t * whole) / tiles));
    const to = Math.min(b, Math.round(((t + 1) * whole) / tiles));
    const n = to > from ? Math.max(1, Math.ceil((to - from) / most)) : 0;
    for (let i = 0; i < n; i++) out.push(from + Math.round(((to - from) * i) / n));
  }
  return [...out, b];
};

/** Null where what is there anyway is all that the screen can show. */
export function plan(
  { id, window, pixels }: View,
  { budget, piece, kept, grid }: Limits,
): Plan | null {
  const files = sources(id);
  const best = files.at(-1)!;
  let width = Math.min(pixels, best.size[0]);
  if (width <= kept * 1.05) return null;
  const aspect = best.size[1] / best.size[0];
  const part = (window[2] - window[0]) * (window[3] - window[1]) * aspect;
  if (part <= 0) return null;
  width = Math.round(Math.min(width, Math.sqrt(budget / part)));
  // The whole view would have to be coarser than what hangs there.
  if (width <= kept) return null;
  const height = Math.round(width * aspect);
  const source = files.find(({ size }) => size[0] >= width * 0.98) ?? best;

  const [x0, y0] = [Math.floor(window[0] * width), Math.floor(window[1] * height)];
  const [x1, y1] = [Math.ceil(window[2] * width), Math.ceil(window[3] * height)];
  let most = piece;
  let [xs, ys] = [cuts(x0, x1, width, grid[0], most), cuts(y0, y1, height, grid[1], most)];
  // Narrow panels of a screen can make many.
  while ((xs.length - 1) * (ys.length - 1) > MOST && most < 1016) {
    most = 1016;
    [xs, ys] = [cuts(x0, x1, width, grid[0], most), cuts(y0, y1, height, grid[1], most)];
  }
  if ((xs.length - 1) * (ys.length - 1) > MOST) return null;
  const pieces: Piece[] = [];
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++) {
      const [x, y, r, b] = [xs[i]!, ys[j]!, xs[i + 1]!, ys[j + 1]!];
      const [col, row] = [
        Math.floor((((x + r) / 2) * grid[0]) / width),
        Math.floor((((y + b) / 2) * grid[1]) / height),
      ];
      const u = (at: number): number => (at / width) * grid[0] - col;
      const v = (at: number): number => (at / height) * grid[1] - row;
      pieces.push({
        material: row * grid[0] + col,
        window: [u(x), v(y), u(r), v(b)],
        x,
        y,
        width: r - x,
        height: b - y,
      });
    }
  return {
    source,
    size: [width, height],
    window: [x0 / width, y0 / height, x1 / width, y1 / height],
    pieces,
  };
}

/** The last tile, `tile` long, that reaches up to `at` of the plan. */
const last = (at: number, k: number, tile: number, all: number): number =>
  Math.min(Math.ceil(at / k / tile), Math.ceil(all / tile)) - 1;

/** Draws the pieces of a plan, one file after the other. Null if `stale` in between. */
async function draw<C extends HTMLCanvasElement | OffscreenCanvas>(
  { source, size, pieces }: Plan,
  create: (width: number, height: number) => C,
  stale: () => boolean,
): Promise<C[] | null> {
  const canvases = pieces.map(({ width, height }) => create(width, height));
  const free = (): null => {
    for (const c of canvases) c.width = 0;
    return null;
  };
  const inks = canvases.map((c) => {
    const ink = c.getContext("2d", {
      willReadFrequently: true,
    }) as OffscreenCanvasRenderingContext2D;
    ink.imageSmoothingQuality = "high";
    return ink;
  });
  const [kx, ky] = [size[0] / source.size[0], size[1] / source.size[1]];
  const left = Math.min(...pieces.map((p) => p.x));
  const top = Math.min(...pieces.map((p) => p.y));
  const right = Math.max(...pieces.map((p) => p.x + p.width));
  const bottom = Math.max(...pieces.map((p) => p.y + p.height));
  const [tw, th] = source.tile;
  try {
    for (let row = Math.floor(top / ky / th); row <= last(bottom, ky, th, source.size[1]); row++)
      for (
        let col = Math.floor(left / kx / tw);
        col <= last(right, kx, tw, source.size[0]);
        col++
      ) {
        const response = await fetch(source.url(col, row));
        if (!response.ok) throw new Error(`${response.status}`);
        const image = await createImageBitmap(await response.blob());
        if (stale()) {
          image.close();
          return free();
        }
        // On whole texels, so that neighbours meet without a line between them.
        const x = Math.round(col * tw * kx);
        const y = Math.round(row * th * ky);
        const w = Math.round((col * tw + image.width) * kx) - x;
        const h = Math.round((row * th + image.height) * ky) - y;
        pieces.forEach((p, i) => {
          if (x < p.x + p.width && x + w > p.x && y < p.y + p.height && y + h > p.y)
            inks[i]!.drawImage(image, x - p.x, y - p.y, w, h);
        });
        image.close();
      }
  } catch (error) {
    free();
    throw error;
  }
  return canvases;
}

const within = (a: Window, b: Window): boolean =>
  a[0] >= b[0] - 1e-6 && a[1] >= b[1] - 1e-6 && a[2] <= b[2] + 1e-6 && a[3] <= b[3] + 1e-6;

/** The view with some more around it, inside the work. */
export function around([u0, v0, u1, v1]: Window): Window {
  const [du, dv] = [((u1 - u0) * (MARGIN - 1)) / 2, ((v1 - v0) * (MARGIN - 1)) / 2];
  return [Math.max(0, u0 - du), Math.max(0, v0 - dv), Math.min(1, u1 + du), Math.min(1, v1 + dv)];
}

/** Where the part in view is shown. */
export interface Target<C> {
  /** Null for a work that it cannot show. */
  limits(id: string): Limits | null;
  create(width: number, height: number): C;
  /** Instead of the one before. */
  put(plan: Plan, canvases: C[]): void;
  clear(): void;
}

/** Decides when the part in view has to be made anew, and makes it. */
export function createCloseUp<C extends HTMLCanvasElement | OffscreenCanvas>(target: Target<C>) {
  /** What is there: the view that it was made for, its part of the work, and how fine. */
  let shown: { id: string; window: Window; pixels: number } | null = null;
  let there = false;
  /** Copied from what `update` gets, which its owner writes anew in every frame. */
  const wanted: View = { id: "", window: [0, 0, 1, 1], pixels: 0 };
  let busy = false;
  let still = 0;
  let waited = 0;
  let pause = 0;

  const clear = (): void => {
    shown = null;
    if (there) target.clear();
    there = false;
  };

  const make = async ({ id, window, pixels }: View): Promise<void> => {
    const limits = target.limits(id);
    const made = limits && plan({ id, window: [...around(window)], pixels }, limits);
    if (!made) {
      clear();
      shown = { id, window: [0, 0, 1, 1], pixels };
      return;
    }
    busy = true;
    try {
      const canvases = await draw(
        made,
        (w, h) => target.create(w, h),
        () => wanted.id !== id,
      );
      if (!canvases) return;
      target.put(made, canvases);
      there = true;
      shown = { id, window: made.window, pixels };
    } catch (error) {
      // What hangs there stays; it tries again.
      console.warn(`detail ${id}`, error);
      pause = 5;
    } finally {
      busy = false;
    }
  };

  return {
    /** Which part of which work is there in full resolution. */
    get shown() {
      return there ? shown : null;
    },
    /** Once per frame, with what is looked at closely. */
    update(dt: number, view: View | null): void {
      pause -= dt;
      if (!view || !SHEETS[view.id]) {
        clear();
        wanted.id = "";
        still = waited = 0;
        return;
      }
      let moved = wanted.id !== view.id || wanted.pixels !== view.pixels;
      wanted.id = view.id;
      wanted.pixels = view.pixels;
      for (let i = 0; i < 4; i++) {
        moved ||= wanted.window[i] !== view.window[i];
        wanted.window[i] = view.window[i]!;
      }
      if (shown && shown.id !== wanted.id) clear();
      still = moved ? 0 : still + dt;
      const enough =
        shown !== null && within(wanted.window, shown.window) && wanted.pixels < shown.pixels * 1.1;
      waited = enough ? 0 : waited + dt;
      if (enough || busy || pause > 0 || (still < STILL && waited < LONGEST)) return;
      waited = 0;
      void make({ ...wanted, window: [...wanted.window] });
    },
  };
}
export type CloseUp = ReturnType<typeof createCloseUp>;

/** In the engine: finer pictures over the work's own, in the light of the room. */
export function createDetail(
  engine: Engine,
  /** The materials of a work, one for each of its tiles. */
  materialsOf: (id: string) => readonly MaterialId[] | undefined,
): CloseUp {
  const { tier, lean = false } = engine.context.quality;
  let pictures: Picture[] = [];
  let materials: readonly MaterialId[] = [];
  const clear = (): void => {
    engine.setPictureDetails([]);
    for (const p of pictures) p.destroy();
    pictures = [];
  };
  return createCloseUp<OffscreenCanvas>({
    limits(id) {
      const own = materialsOf(id);
      if (!own) return null;
      materials = own;
      return limitsOf(id, tier, lean);
    },
    create: (width, height) => new OffscreenCanvas(width, height),
    put({ pieces }, canvases) {
      // The old one goes in the same frame as the new one comes: there is no room for both.
      clear();
      pictures = canvases.map((canvas) => {
        const picture = engine.createPicture(canvas.width, canvas.height, lean);
        picture.update(canvas);
        canvas.width = 0; // gives its memory back at once
        return picture;
      });
      engine.setPictureDetails(
        pieces.map(({ material, window }, i): PictureDetail => ({
          material: materials[material]!,
          picture: pictures[i]!,
          window,
        })),
      );
    },
    clear,
  });
}
