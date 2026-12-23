/** Handwriting: letters as strokes, in several hands. */
import { between } from "../random";
import type { Ctx, Random } from "../types";
import { glyph, type Point } from "./strokes";

export const HANDS = ["marker", "ballpoint", "hurried", "neat", "grandma", "capitals"] as const;
export type Hand = (typeof HANDS)[number];

interface Style {
  color: string;
  /** Line width, stretch and space between letters, the last two in font units. */
  weight: number;
  wide: number;
  gap: number;
  /** Lean to the right, x per y. */
  slant: number;
  /** Lower case height against the font's. */
  low: number;
  /** How far points and whole letters stray, font units. */
  jitter: number;
  drift: number;
  /** Change of line width along a stroke, 0..1. */
  pressure: number;
  /** Chance that a letter runs into the next. */
  joined: number;
  looped?: boolean;
  upper?: boolean;
}

const STYLES: Record<Hand, Style> = {
  marker: {
    color: "#17181c",
    weight: 1.35,
    wide: 1.02,
    gap: 2.2,
    slant: 0.03,
    low: 1.08,
    jitter: 0.22,
    drift: 0.35,
    pressure: 0.12,
    joined: 0,
  },
  ballpoint: {
    color: "#1b2f8f",
    weight: 0.68,
    wide: 0.86,
    gap: 1.6,
    slant: 0.24,
    low: 1,
    jitter: 0.24,
    drift: 0.35,
    pressure: 0.3,
    joined: 0.12,
  },
  hurried: {
    color: "#22232b",
    weight: 0.75,
    wide: 1.14,
    gap: 1.2,
    slant: 0.3,
    low: 0.88,
    jitter: 0.5,
    drift: 0.8,
    pressure: 0.35,
    joined: 0.55,
  },
  neat: {
    color: "#23262b",
    weight: 0.72,
    wide: 0.82,
    gap: 2,
    slant: 0,
    low: 1.02,
    jitter: 0.08,
    drift: 0.1,
    pressure: 0.05,
    joined: 0,
  },
  grandma: {
    color: "#27315e",
    weight: 0.72,
    wide: 0.86,
    gap: 1.3,
    slant: 0.38,
    low: 0.86,
    jitter: 0.12,
    drift: 0.2,
    pressure: 0.55,
    joined: 0.75,
    looped: true,
  },
  capitals: {
    color: "#a3140f",
    weight: 1.7,
    wide: 0.94,
    gap: 2.5,
    slant: 0.1,
    low: 1,
    jitter: 0.32,
    drift: 0.55,
    pressure: 0.22,
    joined: 0,
    upper: true,
  },
};

/** Line height in capital heights. */
export const LINE = 1.6;
const SPACE = 4.6;

export interface WriteOptions {
  hand: Hand;
  random: Random;
  /** Left edge (or middle, right edge) and top, millimetres. */
  x: number;
  y: number;
  /** Height of a capital letter. */
  size: number;
  /** Wraps at spaces beyond this. */
  width?: number;
  align?: "left" | "center" | "right";
  color?: string;
}
/** Where a word landed, for underlines and circles. */
export interface Placed {
  text: string;
  x: number;
  baseline: number;
  width: number;
}
export interface Written {
  width: number;
  height: number;
  words: Placed[];
}

const shown = (text: string, hand: Hand): string =>
  STYLES[hand].upper ? text.toUpperCase() : text;

/** Advance in font units. It never depends on chance, so that `fit` and `write` agree. */
function advance(text: string, s: Style): number {
  let units = 0;
  for (const char of text)
    units += char === " " ? SPACE + s.gap : glyph(char, s.looped).width * s.wide + s.gap;
  return units;
}

/** Width in millimetres of one line, with the lean of its last letter. */
export function measure(text: string, hand: Hand, size: number): number {
  const s = STYLES[hand];
  const line = shown(text, hand);
  return line ? (advance(line, s) - s.gap + s.slant * 10 + s.weight) * (size / 10) : 0;
}

/** The lines that `write` sets; a word wider than the line is cut. */
export function wrap(text: string, hand: Hand, size: number, width = Infinity): string[] {
  const lines: string[] = [];
  for (const paragraph of shown(text, hand).split("\n")) {
    let line = "";
    for (let word of paragraph.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer, hand, size) <= width) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      while (word.length > 1 && measure(word, hand, size) > width) {
        let n = word.length - 1;
        while (n > 1 && measure(word.slice(0, n), hand, size) > width) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

/** The largest `size` up to `most` at which `text`, wrapped to `width`, fits without cutting a word. */
export function fit(text: string, hand: Hand, width: number, height: number, most: number): number {
  const words = shown(text, hand).split(/\s+/);
  const fits = (size: number) =>
    words.every((w) => measure(w, hand, size) <= width) &&
    wrap(text, hand, size, width).length * size * LINE <= height;
  if (fits(most)) return most;
  let [low, high] = [0, most];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

type XY = [number, number];

/** A centripetal Catmull-Rom line through the points; it does not overshoot at uneven spacing. */
export function smooth(points: readonly XY[], steps = 6): XY[] {
  if (points.length < 3) return [...points];
  const [a, b] = [points[0]!, points[1]!];
  const [y, z] = [points.at(-2)!, points.at(-1)!];
  const all: XY[] = [
    [2 * a[0] - b[0], 2 * a[1] - b[1]],
    ...points,
    [2 * z[0] - y[0], 2 * z[1] - y[1]],
  ];
  const out: XY[] = [a];
  for (let i = 1; i < all.length - 2; i++) {
    const p = [all[i - 1]!, all[i]!, all[i + 1]!, all[i + 2]!];
    const t = [0];
    for (let k = 1; k < 4; k++)
      t[k] =
        t[k - 1]! +
        Math.max(1e-4, Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]) ** 0.5);
    for (let n = 1; n <= steps; n++) {
      const u = t[1]! + ((t[2]! - t[1]!) * n) / steps;
      const mix = (from: XY, to: XY, t0: number, t1: number): XY => {
        const w = (u - t0) / (t1 - t0);
        return [from[0] + (to[0] - from[0]) * w, from[1] + (to[1] - from[1]) * w];
      };
      const a1 = mix(p[0]!, p[1]!, t[0]!, t[1]!);
      const a2 = mix(p[1]!, p[2]!, t[1]!, t[2]!);
      const a3 = mix(p[2]!, p[3]!, t[2]!, t[3]!);
      const b1 = mix(a1, a2, t[0]!, t[2]!);
      const b2 = mix(a2, a3, t[1]!, t[3]!);
      out.push(mix(b1, b2, t[1]!, t[2]!));
    }
  }
  return out;
}

/** A pen line whose width swells and fades. */
export function penLine(
  c: Ctx,
  points: readonly XY[],
  width: number,
  pressure: number,
  random: Random,
) {
  if (points.length === 1) {
    c.beginPath();
    c.arc(points[0]![0], points[0]![1], width * 0.62, 0, Math.PI * 2);
    c.fillStyle = c.strokeStyle;
    c.fill();
    return;
  }
  const piece = 5;
  const phase = random() * 6;
  for (let from = 0; from < points.length - 1; from += piece) {
    c.lineWidth = width * (1 + pressure * 0.8 * Math.sin(phase + from * 0.23));
    c.beginPath();
    c.moveTo(...points[from]!);
    for (const p of points.slice(from + 1, from + piece + 1)) c.lineTo(...p);
    c.stroke();
  }
}

/** One stroke of a glyph as the hand draws it: jittered, then smoothed between its corners. */
function drawn(stroke: readonly Point[], place: (p: Point) => XY): XY[] {
  const out: XY[] = [];
  let run: XY[] = [];
  for (const [i, p] of stroke.entries()) {
    run.push(place(p));
    if (i > 0 && (p.corner || i === stroke.length - 1)) {
      // A ruled line needs a middle that may stray, or it looks printed.
      if (run.length === 2) {
        const [a, b] = [stroke[i - 1]!, p];
        run.splice(1, 0, place({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, corner: false }));
      }
      out.push(...smooth(run));
      run = [run.at(-1)!];
    }
  }
  return out.length ? out : run;
}

/** Draws `text` and returns the space it took and where its words are. */
export function write(c: Ctx, text: string, o: WriteOptions): Written {
  const s = STYLES[o.hand];
  const { random } = o;
  const unit = o.size / 10;
  const lines = wrap(text, o.hand, o.size, o.width);
  const words: Placed[] = [];
  let widest = 0;
  c.save();
  c.strokeStyle = o.color ?? s.color;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [row, line] of lines.entries()) {
    const width = measure(line, o.hand, o.size);
    widest = Math.max(widest, width);
    const left = o.x - (o.align === "center" ? width / 2 : o.align === "right" ? width : 0);
    const base = o.y + o.size * (1.15 + row * LINE);
    const slope = between(random, -0.012, 0.012) * (1 + s.drift);
    const wave = random() * 6;
    const fall = (x: number) => slope * (x - left - width / 2);
    let pen = left + (s.weight / 2) * unit;
    let tail: XY | undefined;
    let word: Placed | undefined;
    for (const char of line) {
      if (char === " ") {
        pen += (SPACE + s.gap) * unit;
        word = tail = undefined;
        continue;
      }
      const g = glyph(char, s.looped);
      const lift =
        (Math.sin(wave + pen / (o.size * 3)) * 0.6 + between(random, -0.5, 0.5)) * s.drift;
      const [sx, sy] = [between(random, 0.93, 1.07), between(random, 0.92, 1.08)];
      const turn = between(random, -0.09, 0.09) * s.jitter * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const low = char !== char.toUpperCase() ? s.low : 1;
      const start = pen;
      const place = (p: Point): XY => {
        // Only the body of a small letter shrinks; ascenders still reach up.
        const up = p.y <= 6.2 ? p.y * low : p.y - 6.2 * (1 - low) * Math.max(0, (10.8 - p.y) / 4.6);
        const x = (p.x - g.width / 2) * s.wide * sx + between(random, -s.jitter, s.jitter);
        const y = up * sy + between(random, -s.jitter, s.jitter);
        const rx = x * cos - (y - 3) * sin + (g.width / 2) * s.wide;
        const ry = x * sin + (y - 3) * cos + 3 + lift;
        const at = start + (rx + ry * s.slant) * unit;
        return [at, base - ry * unit + fall(at)];
      };
      const strokes = g.strokes.map((stroke) => drawn(stroke, place));
      const first = strokes[0]![0]!;
      const letter = /\p{L}/u.test(char);
      // Only into a letter that starts at its left, or the join strikes it through.
      const near =
        tail !== undefined &&
        first[0] - tail[0] < o.size * 0.7 &&
        first[0] - start < g.width * unit * 0.45;
      // A join into an "r" turns it into an "o" or a "c".
      if (tail && letter && near && char !== "r" && random() < s.joined) {
        const dip = Math.max(tail[1], first[1]) + unit * 0.4;
        penLine(
          c,
          smooth([tail, [(tail[0] + first[0]) / 2, dip], first]),
          s.weight * unit * 0.5,
          0,
          random,
        );
      }
      for (const points of strokes) penLine(c, points, s.weight * unit, s.pressure, random);
      // The stroke that ends lowest and furthest right is where the pen leaves the letter.
      const ends = strokes
        .map((p) => p.at(-1)!)
        .filter((p) => base + fall(p[0]) - p[1] < 2.5 * unit);
      tail = letter && char !== "r" ? ends.toSorted((a, b) => b[0] - a[0])[0] : undefined;
      pen += (g.width * s.wide + s.gap) * unit;
      if (!word)
        words.push((word = { text: "", x: start, baseline: base + fall(start), width: 0 }));
      word.text += char;
      word.width = pen - word.x - s.gap * unit;
    }
  }
  c.restore();
  return { width: widest, height: lines.length * o.size * LINE, words };
}
