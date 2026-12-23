/** What the pieces of art are painted with: a sheet, type, figures and the wear of paper. */
import type { Ctx, Random } from "../../types";
import { write, type WriteOptions } from "../hand";
import { ellipse, HUE, INK, PAPER_WHITE, Pen, type Pt, rrect, smooth } from "../figures/ink";
import { figure, type FigureOptions, type Name } from "../figures/library";
import type { Box } from "../figures/scenery";
import { block, type TextStyle } from "../figures/type";

export { ellipse, HUE, INK, PAPER_WHITE, rrect, smooth, type Box, type Pt };

export interface Sheet {
  c: Ctx;
  random: Random;
  pen: Pen;
  /** The words of the prop; `lines` are its lines. */
  text: string;
  lines: readonly string[];
  w: number;
  h: number;
}

/** A piece of art: the whole object (`paint`), or a picture for a board that others draw. */
export interface Art {
  width: number;
  height: number;
  /** Pixels per millimetre worth having from close by. */
  density?: number;
  /** False for what is not paper on a wall: no creases. */
  aged?: boolean;
  paint?(s: Sheet): void;
  scene?(c: Ctx, box: Box, random: Random): void;
}

export const sheetOf = (
  c: Ctx,
  random: Random,
  text: string,
  w: number,
  h: number,
  weight = w / 140,
): Sheet => ({ c, random, pen: new Pen(c, random, weight), text, lines: text.split("\n"), w, h });

export const poster = (paint: (s: Sheet) => void, o: Partial<Art> = {}): Art => ({
  width: 420,
  height: 594,
  density: 1.2,
  paint,
  ...o,
});
export const sticker = (
  width: number,
  height: number,
  paint: (s: Sheet) => void,
  density = 3,
): Art => ({ width, height, density, aged: false, paint });
/** The wrap-around print of a mug: the middle of the motif is at x = 120. */
export const mug = (paint: (s: Sheet) => void): Art => ({
  width: 240,
  height: 85,
  density: 2,
  aged: false,
  paint,
});

export function rect(s: Sheet, color: string, x = 0, y = 0, w = s.w, h = s.h): void {
  s.c.fillStyle = color;
  s.c.fillRect(x, y, w, h);
}
export function frame(s: Sheet, color: string, inset: number, width: number): void {
  s.c.strokeStyle = color;
  s.c.lineWidth = width;
  s.c.strokeRect(inset, inset, s.w - 2 * inset, s.h - 2 * inset);
}
export const type = (
  s: Sheet,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: TextStyle = {},
): number => block(s.c, text, x, y, w, h, style);

/** A figure with its top left at (x, y) in a square of side `size`. */
export const fig = (
  s: Sheet,
  name: Name,
  x: number,
  y: number,
  size: number,
  o: FigureOptions = {},
): void => figure(s.c, name, x, y, size, s.random, o);

export const note = (s: Sheet, text: string, o: Omit<WriteOptions, "random">) =>
  write(s.c, text, { ...o, random: s.random });

export function line(s: Sheet, points: readonly Pt[], width = s.pen.w, color = INK): void {
  s.pen.line(points, width, color);
}

/** A speech bubble with its tail at `tip`. */
export function bubble(s: Sheet, b: Box, tip: Pt, text: string, style: TextStyle = {}): void {
  const { x, y, width: w, height: h } = b;
  const below = tip[1] > y + h / 2;
  const edge = below ? y + h : y;
  const at = Math.max(x + w * 0.2, Math.min(x + w * 0.8, tip[0]));
  const half = Math.min(w, h) * 0.14;
  s.pen.form(rrect(x, y, w, h, Math.min(w, h) * 0.3), PAPER_WHITE, { flat: true });
  s.pen.flat(
    [
      [at - half, edge + (below ? -s.pen.w : s.pen.w)],
      [at + half, edge + (below ? -s.pen.w : s.pen.w)],
      tip,
    ],
    PAPER_WHITE,
  );
  s.pen.line([[at - half, edge], tip, [at + half, edge]]);
  type(s, text, x + w * 0.06, y + h * 0.08, w * 0.88, h * 0.84, { weight: 800, ...style });
}

/** A band of paper tape that holds something. */
export function tape(s: Sheet, x: number, y: number, w: number, turn: number): void {
  s.c.save();
  s.c.translate(x, y);
  s.c.rotate(turn);
  rect(s, "rgba(232,220,170,0.75)", -w / 2, -w * 0.16, w, w * 0.32);
  s.c.restore();
}

/** Grain: paper, stone, cloth. */
export function speckle(s: Sheet, n: number, size: number, dark = 0.14, light = 0.2): void {
  for (let i = 0; i < n; i++) {
    s.c.fillStyle = s.random() < 0.5 ? `rgba(90,60,30,${dark})` : `rgba(255,255,255,${light})`;
    s.c.fillRect(s.random() * s.w, s.random() * s.h, size, size);
  }
}

/** Rays from a point, for posters that shout. */
export function rays(s: Sheet, x: number, y: number, color: string, n = 24): void {
  s.c.fillStyle = color;
  const far = s.w + s.h;
  for (let i = 0; i < n; i += 2) {
    s.c.beginPath();
    s.c.moveTo(x, y);
    for (const k of [i, i + 1])
      s.c.lineTo(
        x + far * Math.cos((k * 2 * Math.PI) / n),
        y + far * Math.sin((k * 2 * Math.PI) / n),
      );
    s.c.fill();
  }
}

/** Paper that has hung on a wall for a while. */
export function age(c: Ctx, random: Random, w: number, h: number): void {
  c.fillStyle = "rgba(236,214,160,0.1)";
  c.fillRect(0, 0, w, h);
  const sun = c.createLinearGradient(0, 0, w, h);
  sun.addColorStop(0, "rgba(255,252,235,0.14)");
  sun.addColorStop(0.55, "rgba(255,252,235,0)");
  sun.addColorStop(1, "rgba(60,40,20,0.1)");
  c.fillStyle = sun;
  c.fillRect(0, 0, w, h);
  // Folded twice: each crease has a lit and a shaded side.
  for (const [x, y, dx, dy] of [
    [0, h / 2, w, 1.4],
    [w / 2, 0, 1.4, h],
  ] as const) {
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fillRect(x, y, dx, dy);
    c.fillStyle = "rgba(40,25,10,0.14)";
    c.fillRect(x + (dx < dy ? 1.4 : 0), y + (dx < dy ? 0 : 1.4), dx, dy);
  }
  for (let i = 0; i < (w * h) / 360; i++) {
    c.fillStyle = random() < 0.5 ? "rgba(90,60,30,0.14)" : "rgba(255,255,255,0.2)";
    c.fillRect(random() * w, random() * h, 1, 1);
  }
}
