/**
 * The drawings on props, streamed: each has a thumbnail for good and gets a sharp picture while it is
 * close enough to read. At most one canvas is painted per frame.
 */
import type { Engine, Material, MaterialId, Picture } from "@vektor/engine";
import { AREAS, type V3 } from "../building/plan";
import { budgetFor, cellsOf, sharpSize, type Size, thumbnailSize } from "./budget";
import { seeded } from "./random";
import type { Drawing } from "./types";

export interface SheetSpec {
  drawing: Drawing;
  seed: string;
  /** What lies below the picture. */
  below: Material;
  /** In the world: middle and radius of its mesh. */
  middle: V3;
  radius: number;
  /** Its mean normal; zero for one that wraps around and shows from all sides. */
  normal: V3;
  room: number;
}

export interface SheetOptions {
  /** For pictures: paint everything around at once. */
  still?: boolean;
  canvas?: (width: number, height: number) => OffscreenCanvas;
  /** Milliseconds. */
  now?: () => number;
}

export interface Sheets {
  /** One per spec, to draw its mesh with. */
  materials: MaterialId[];
  show(index: number, visible: boolean): void;
  update(dt: number, eye: ArrayLike<number>, look: ArrayLike<number>): void;
}

/** Metres. */
const SHARP_WITHIN = 2.8;
const THUMBNAIL_WITHIN = 22;
const LIVE_WITHIN = 6;
const STILL_WITHIN = 25;
export const SLOTS = 16;
const CANVASES = 4;
/** A paint that took longer than this many milliseconds is followed by a rest of a few times as long. */
const CHEAP = 2;
const REST = 4;

interface Sheet extends SheetSpec {
  material: MaterialId;
  thumbnail: Picture;
  sharp: Picture | null;
  /** The sharp picture to be, and what it takes from the pages. */
  size: Size;
  cells: number;
  /** Metres within which it is worth it; 0 if the thumbnail is as good. */
  reach: number;
  painted: boolean;
  paintedAt: number;
  visible: boolean;
  /** Frame in which it was last close enough for the sharp one. */
  wanted: number;
  /** Of this frame: metres to it, and how much it can wait. */
  far: number;
  score: number;
  facing: boolean;
}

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

export function createSheets(
  engine: Engine,
  specs: readonly SheetSpec[],
  options: SheetOptions = {},
): Sheets {
  const now = options.now ?? (() => performance.now());
  const canvasOf = createCanvases(options.canvas ?? ((w, h) => new OffscreenCanvas(w, h)));
  const budget = budgetFor(
    engine.context.quality.tier,
    specs.map((s) => s.drawing),
  );
  const sheets: Sheet[] = specs.map((spec, i) => {
    const small = thumbnailSize(spec.drawing, budget.thumbnails[i]!);
    const size = sharpSize(spec.drawing, budget.largest);
    const thumbnail = engine.createPicture(small.width, small.height);
    const longer = Math.max(spec.drawing.width, spec.drawing.height);
    // Big things are read from further away.
    const reach = Math.min(5, SHARP_WITHIN * Math.max(1, Math.sqrt(longer / 500)));
    return {
      ...spec,
      material: engine.addMaterial({ ...spec.below, picture: thumbnail }),
      thumbnail,
      sharp: null,
      size,
      cells: cellsOf(size),
      reach: size.width > small.width * 1.25 ? reach : 0,
      painted: false,
      paintedAt: 0,
      visible: true,
      wanted: -1,
      far: Infinity,
      score: Infinity,
      facing: false,
    };
  });
  /** Those that have a sharp picture. */
  const slots: Sheet[] = [];
  let used = 0;
  let time = 0;
  let frame = 0;
  let restUntil = 0;
  let allAtOnce = options.still === true;
  /** For stills: where everything was painted for. */
  const from: [number, number, number] = [0, 0, 0];

  function paint(sheet: Sheet, picture: Picture): void {
    const { drawing } = sheet;
    const canvas = canvasOf(picture.width, picture.height);
    const c = canvas.getContext("2d")!;
    c.reset();
    c.scale(picture.width / drawing.width, picture.height / drawing.height);
    drawing.paint(c, seeded(sheet.seed), drawing.live ? time : 0);
    picture.update(canvas);
    sheet.painted = true;
    sheet.paintedAt = time;
  }

  function drop(sheet: Sheet): void {
    if (!sheet.sharp) return;
    engine.setPicture(sheet.material, sheet.thumbnail);
    sheet.sharp.destroy();
    sheet.sharp = null;
    used -= sheet.cells;
    slots.splice(slots.indexOf(sheet), 1);
  }

  /** May `other` give up its slot for `sheet`? Not while both are read and about as near. */
  const yields = (other: Sheet, sheet: Sheet): boolean =>
    other.wanted !== frame || other.score > sheet.score + 0.5;

  function fits(sheet: Sheet, limit: number): boolean {
    let count = slots.length;
    let taken = used;
    for (const other of slots) {
      if (!yields(other, sheet)) continue;
      count--;
      taken -= other.cells;
    }
    return count < limit && taken + sheet.cells <= budget.sharp;
  }

  /** Makes room by dropping the least recently useful ones, then paints. */
  function sharpen(sheet: Sheet, limit: number): void {
    while (slots.length >= limit || used + sheet.cells > budget.sharp) {
      let oldest: Sheet | undefined;
      for (const other of slots) {
        if (!yields(other, sheet)) continue;
        // The longest unread goes first; of those read just now the one that can wait most.
        const staler = !oldest || other.wanted < oldest.wanted;
        if (staler || (other.wanted === oldest!.wanted && other.score > oldest!.score))
          oldest = other;
      }
      if (!oldest) return;
      drop(oldest);
    }
    const picture = engine.createPicture(sheet.size.width, sheet.size.height);
    paint(sheet, picture);
    engine.setPicture(sheet.material, picture);
    sheet.sharp = picture;
    used += sheet.cells;
    slots.push(sheet);
  }

  /** Where every sheet is as seen from here, and which are close enough to be read. */
  function survey(eye: ArrayLike<number>, look: ArrayLike<number>): void {
    let here = -1;
    for (let i = 0; i < AREAS.length && here < 0; i++) {
      const { min, max } = AREAS[i]!;
      if (
        eye[0]! >= min[0] &&
        eye[0]! <= max[0] &&
        eye[1]! >= min[1] &&
        eye[1]! <= max[1] &&
        eye[2]! >= min[2] &&
        eye[2]! <= max[2]
      )
        here = i;
    }
    for (const sheet of sheets) {
      const { middle, normal, radius } = sheet;
      const x = middle[0] - eye[0]!;
      const y = middle[1] - eye[1]!;
      const z = middle[2] - eye[2]!;
      const distance = Math.hypot(x, y, z);
      const front = x * normal[0] + y * normal[1] + z * normal[2] <= 0;
      const ahead = x * look[0]! + y * look[1]! + z * look[2]! >= 0.35 * distance - radius;
      sheet.far = Math.max(0, distance - radius / 2);
      sheet.facing = front && ahead;
      sheet.score = sheet.far + (sheet.room === here ? 0 : 5) + (ahead ? 0 : 3) + (front ? 0 : 4);
      // One that is already sharp stays so a little further out.
      const reach = sheet.reach * (sheet.sharp ? 1.2 : 1);
      if (sheet.visible && sheet.facing && sheet.far < reach) sheet.wanted = frame;
    }
  }

  function paintAll(): void {
    const near = sheets.filter((s) => s.visible && s.far < STILL_WITHIN);
    near.sort((a, b) => a.score - b.score);
    for (const sheet of near) paint(sheet, sheet.sharp ?? sheet.thumbnail);
    for (const sheet of near) {
      if (sheet.wanted === frame && !sheet.sharp && fits(sheet, Infinity)) sharpen(sheet, Infinity);
    }
  }

  /** The most urgent paint, if any. */
  function paintNext(): void {
    let next: Sheet | null = null;
    let sharp = false;
    let least = Infinity;
    for (const sheet of sheets) {
      if (!sheet.visible) continue;
      let score = Infinity;
      let wantsSharp = false;
      if (!sheet.painted) {
        if (sheet.far < THUMBNAIL_WITHIN) score = sheet.score;
      } else if (sheet.wanted === frame && !sheet.sharp && fits(sheet, SLOTS)) {
        score = sheet.score + 0.5;
        wantsSharp = true;
      } else if (
        sheet.drawing.live &&
        sheet.facing &&
        sheet.far < LIVE_WITHIN &&
        time - sheet.paintedAt >= sheet.drawing.live
      ) {
        score = sheet.score + 1;
      }
      if (score < least) [least, next, sharp] = [score, sheet, wantsSharp];
    }
    if (!next) return;
    const start = now();
    if (sharp) sharpen(next, SLOTS);
    else paint(next, next.sharp ?? next.thumbnail);
    const end = now();
    restUntil = end - start > CHEAP ? end + REST * (end - start) : end;
  }

  return {
    materials: sheets.map((s) => s.material),
    show(index, visible) {
      const sheet = sheets[index]!;
      if (sheet.visible === visible) return;
      sheet.visible = visible;
      if (!visible) drop(sheet);
      else if (options.still) allAtOnce = true;
    },
    update(dt, eye, look) {
      time += dt;
      frame++;
      survey(eye, look);
      if (
        options.still &&
        Math.hypot(eye[0]! - from[0], eye[1]! - from[1], eye[2]! - from[2]) > 1
      ) {
        for (let i = 0; i < 3; i++) from[i] = eye[i]!;
        allAtOnce = true;
      }
      if (allAtOnce) {
        allAtOnce = false;
        paintAll();
      } else if (now() >= restUntil) paintNext();
    },
  };
}
