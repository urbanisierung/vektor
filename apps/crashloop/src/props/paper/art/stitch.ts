/** Cross-stitch: letters and motifs made of little crosses, as on Grandma's cloth. */
import type { Ctx, Random } from "../../types";

/** 5 x 7 cells, one number of five bits per row. Only the letters that are embroidered. */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  E: [31, 16, 16, 30, 16, 16, 31],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  M: [17, 27, 21, 21, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
};

export function cross(
  c: Ctx,
  random: Random,
  x: number,
  y: number,
  d: number,
  color: string,
): void {
  c.lineCap = "round";
  c.strokeStyle = color;
  c.lineWidth = d * 0.34;
  const j = () => (random() - 0.5) * d * 0.14;
  for (const [a, b] of [
    [0.1, 0.9],
    [0.9, 0.1],
  ] as const) {
    c.beginPath();
    c.moveTo(x + d * 0.1 + j(), y + d * a + j());
    c.lineTo(x + d * 0.9 + j(), y + d * b + j());
    c.stroke();
  }
}

/** A line of capitals, centred on `cx`, its top at `y`; `d` is the size of one stitch. */
export function stitched(
  c: Ctx,
  random: Random,
  text: string,
  cx: number,
  y: number,
  d: number,
  color: string,
): void {
  let x = cx - ((text.length * 6 - 1) * d) / 2;
  for (const letter of text) {
    GLYPHS[letter]?.forEach((bits, row) => {
      for (let i = 0; i < 5; i++)
        if (bits & (16 >> i)) cross(c, random, x + i * d, y + row * d, d, color);
    });
    x += 6 * d;
  }
}

/** Motifs given as rows of characters; each character has a colour. */
export function motif(
  c: Ctx,
  random: Random,
  rows: readonly string[],
  x: number,
  y: number,
  d: number,
  colors: Readonly<Record<string, string>>,
): void {
  rows.forEach((row, j) => {
    [...row].forEach((k, i) => {
      const color = colors[k];
      if (color) cross(c, random, x + i * d, y + j * d, d, color);
    });
  });
}

export const ROSE = [
  "...rrr...",
  "..rRRRr..",
  ".rRrrrRr.",
  ".rRrRRrR.",
  "ggrRrrrRr",
  "gGgrRRRr.",
  ".gg.rrr..",
];
