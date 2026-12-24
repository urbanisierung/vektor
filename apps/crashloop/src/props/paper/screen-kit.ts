/** What every monitor shares: dark glass, type that fits, glow. All in millimetres of 520 x 292. */
import type { Ctx, Drawing, Random } from "../types";
import { print, widthOf } from "./stock";

export const [W, H] = [520, 292];
export const [TEXT, DIM, GREEN, AMBER, RED, BLUE] = [
  "#dbe6f0",
  "#6f8296",
  "#4ee08a",
  "#ffbf3f",
  "#ff5d5d",
  "#55b7ff",
];

export type Show = (c: Ctx, random: Random, time: number) => void;

export function monitor(show: Show, live?: number, ground = "#0a1119"): Drawing {
  return {
    width: W,
    height: H,
    density: 1.8,
    ...(live !== undefined && { live }),
    paint(c, random, time) {
      c.save();
      c.fillStyle = ground;
      c.fillRect(0, 0, W, H);
      show(c, random, time);
      c.restore();
    },
  };
}

export const bar = (c: Ctx, x: number, y: number, w: number, h: number, colour: string) => {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
};

export function card(c: Ctx, x: number, y: number, w: number, h: number, colour = "#121d29") {
  c.fillStyle = colour;
  c.beginPath();
  c.roundRect(x, y, w, h, 8);
  c.fill();
}

export interface Glow {
  colour?: string;
  align?: "left" | "center" | "right";
  family?: "sans-serif" | "monospace";
  bold?: boolean;
  within?: number;
  /** Dark on a lit panel: nothing shines. */
  flat?: boolean;
}
/** A line that lights the glass around it. */
export function glow(c: Ctx, text: string, x: number, y: number, size: number, o: Glow = {}) {
  const colour = o.colour ?? TEXT;
  c.shadowColor = colour;
  c.shadowBlur = o.flat ? 0 : size * 0.25;
  print(c, text, x, y, size, { ...o, colour });
  c.shadowBlur = 0;
}

/** The size at which every line is narrower than `width`. */
export function sizeFor(
  c: Ctx,
  lines: readonly string[],
  width: number,
  most: number,
  o: Glow = {},
): number {
  const widest = Math.max(1, ...lines.map((l) => widthOf(c, l, 100, o)));
  return Math.min(most, (width * 100) / widest);
}

export function title(c: Ctx, text: string, right = "", colour = DIM) {
  bar(c, 0, 0, W, 34, "#141f2c");
  glow(c, text, 16, 23, 15, { bold: true, colour, within: right ? 330 : 488 });
  if (right) glow(c, right, W - 16, 23, 13, { align: "right", colour: DIM, within: 150 });
}

export function spark(
  c: Ctx,
  values: readonly number[],
  x: number,
  y: number,
  w: number,
  h: number,
  colour: string,
) {
  c.beginPath();
  values.forEach((v, i) => c.lineTo(x + (i / (values.length - 1)) * w, y + h - v * h));
  c.strokeStyle = colour;
  c.lineWidth = 2.5;
  c.stroke();
  c.lineTo(x + w, y + h);
  c.lineTo(x, y + h);
  c.globalAlpha = 0.14;
  c.fillStyle = colour;
  c.fill();
  c.globalAlpha = 1;
}
