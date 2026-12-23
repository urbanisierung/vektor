/** What the forms, signs and boards share: text that always fits, and stationery. All in millimetres. */
import { between } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { fit, type Hand, type Placed, write, type Written } from "./hand";
import { lines, print, type Print, scribble, widthOf } from "./stock";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const box = (x: number, y: number, width: number, height: number): Box => ({
  x,
  y,
  width,
  height,
});

/** A look: its size, and how the words go onto it. */
export interface Look {
  size: readonly [number, number];
  density?: number;
  paint(c: Ctx, text: string, random: Random): void;
}
export const drawn = (look: Look, text: string): Drawing => ({
  width: look.size[0],
  height: look.size[1],
  density: look.density ?? 2.4,
  paint(c, random) {
    c.save();
    look.paint(c, text, random);
    c.restore();
  },
});

export const head = (text: string): [string, string] => {
  const [first = "", ...rest] = text.split("\n");
  return [first, rest.join("\n").replace(/^\n+/, "")];
};

export interface Typed extends Print {
  /** Line height per size. */
  leading?: number;
  /** Share of the spare height above the text, 0 top, 0.5 middle. */
  down?: number;
}
/** Printed lines, as large as fit the box up to `most`. Returns the baseline below the last one. */
export function type(c: Ctx, text: string, b: Box, most: number, p: Typed = {}): number {
  const leading = p.leading ?? 1.35;
  let size = most;
  let set = lines(c, text, size, b.width, p);
  const fits = () =>
    set.length * size * leading <= b.height && set.every((l) => widthOf(c, l, size, p) <= b.width);
  while (size > 0.8 && !fits()) set = lines(c, text, (size *= 0.95), b.width, p);
  const top = b.y + Math.max(0, b.height - set.length * size * leading) * (p.down ?? 0);
  const x = p.align === "center" ? b.x + b.width / 2 : p.align === "right" ? b.x + b.width : b.x;
  set.forEach((l, i) => print(c, l, x, top + size * (0.95 + i * leading), size, p));
  return top + set.length * size * leading;
}

export interface Penned {
  hand: Hand;
  random: Random;
  most: number;
  colour?: string;
  align?: "left" | "center";
  down?: number;
}
/** Handwriting that fills the box as far as `most` allows. */
export function pen(
  c: Ctx,
  text: string,
  b: Box,
  o: Penned,
): Written & { size: number; y: number } {
  const size = fit(text, o.hand, b.width, b.height, o.most);
  // The height follows from the wrapped lines; written far off the paper to learn it.
  const at = { hand: o.hand, size, width: b.width, x: 0 };
  const probe = write(c, text, { ...at, random: () => 0.5, y: -1e5 });
  const y = b.y + Math.max(0, b.height - probe.height) * (o.down ?? 0);
  const made = write(c, text, {
    ...at,
    random: o.random,
    x: o.align === "center" ? b.x + b.width / 2 : b.x,
    y,
    ...(o.align && { align: o.align }),
    ...(o.colour && { color: o.colour }),
  });
  return { ...made, size, y };
}

export function line(
  c: Ctx,
  x: number,
  y: number,
  x2: number,
  y2: number,
  w = 0.4,
  col = "#3a3b40",
) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
export function frame(c: Ctx, b: Box, w = 0.5, col = "#3a3b40") {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.strokeRect(b.x, b.y, b.width, b.height);
}
export function fill(c: Ctx, b: Box, col: string) {
  c.fillStyle = col;
  c.fillRect(b.x, b.y, b.width, b.height);
}
export function disc(c: Ctx, x: number, y: number, r: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function poly(c: Ctx, points: readonly (readonly [number, number])[], col: string) {
  c.fillStyle = col;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.fill();
}

/** A rubber stamp, a little askew, not everywhere inked. */
export function stamp(
  c: Ctx,
  text: string,
  at: { x: number; y: number; size: number; angle?: number; colour?: string },
  random: Random,
) {
  const col = at.colour ?? "rgba(180,30,25,0.72)";
  const rows = text.split("\n");
  c.save();
  c.translate(at.x, at.y);
  c.rotate(at.angle ?? between(random, -0.2, 0.1));
  const w = Math.max(...rows.map((r) => widthOf(c, r, at.size, { bold: true }))) + at.size * 1.2;
  const h = rows.length * at.size * 1.2 + at.size * 0.7;
  c.strokeStyle = col;
  c.lineWidth = at.size * 0.13;
  c.strokeRect(-w / 2, -h / 2, w, h);
  rows.forEach((r, i) =>
    print(c, r, 0, -h / 2 + at.size * (1.25 + i * 1.2), at.size, {
      bold: true,
      align: "center",
      colour: col,
    }),
  );
  c.restore();
}

/** A drawing pin seen from the front. */
export function pin(c: Ctx, x: number, y: number, r: number, col = "#c0271c") {
  disc(c, x + r * 0.5, y + r * 0.7, r, "rgba(0,0,0,0.25)");
  disc(c, x, y, r, col);
  disc(c, x - r * 0.3, y - r * 0.35, r * 0.35, "rgba(255,255,255,0.65)");
}

export function punched(c: Ctx, x: number, ys: readonly number[], r = 3) {
  for (const y of ys) {
    disc(c, x, y, r, "#6e6a62");
    disc(c, x + r * 0.12, y + r * 0.15, r * 0.86, "#3c3a36");
  }
}

/** The bottom right corner, folded over. */
export function dogEar(c: Ctx, w: number, h: number, s: number) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  poly(
    c,
    [
      [w, h],
      [w, h - s],
      [w - s, h],
    ],
    "#000",
  );
  c.restore();
  poly(
    c,
    [
      [w - s, h - s],
      [w, h - s],
      [w - s, h],
    ],
    "#e4ddcb",
  );
  line(c, w - s, h, w - s, h - s, 0.3, "rgba(60,40,10,0.3)");
  line(c, w - s, h - s, w, h - s, 0.3, "rgba(60,40,10,0.3)");
}

export function dashed(c: Ctx, x: number, y: number, x2: number, y2: number, col = "#55585e") {
  c.setLineDash([2.2, 1.8]);
  line(c, x, y, x2, y2, 0.45, col);
  c.setLineDash([]);
}

export function underline(c: Ctx, w: Placed, size: number, colour: string, random: Random) {
  const y = w.baseline + size * 0.32;
  scribble(
    c,
    [
      [w.x, y],
      [w.x + w.width / 2, y + size * 0.12],
      [w.x + w.width, y - size * 0.06],
    ],
    { colour, width: size * 0.09, random },
  );
}

export function ring(
  c: Ctx,
  at: { x: number; y: number; rx: number; ry: number },
  o: { colour: string; width: number; random: Random },
) {
  const points = Array.from({ length: 12 }, (_, i): [number, number] => {
    const a = -2.4 + i * 0.62;
    return [at.x + Math.cos(a) * at.rx, at.y + Math.sin(a) * at.ry * (1 + i * 0.01)];
  });
  scribble(c, points, { ...o, wobble: o.width * 0.5 });
}

/** A signature that reads as nothing. */
export function autograph(c: Ctx, x: number, y: number, w: number, colour: string, random: Random) {
  const points = Array.from({ length: 12 }, (_, i): [number, number] => [
    x + (i * w) / 12 + between(random, -w, w) / 14,
    y + between(random, -w, w) * (i < 3 ? 0.14 : 0.06),
  ]);
  scribble(c, points, { colour, width: Math.max(0.4, w / 90), random });
}

/** Blue lines to write on. */
export function ruled(c: Ctx, x: number, y: number, w: number, h: number, step: number) {
  for (let at = y + step; at < y + h; at += step) line(c, x, at, x + w, at, 0.25, "#9db6d6");
}
