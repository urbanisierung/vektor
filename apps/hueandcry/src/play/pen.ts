/** A constable's hand: block letters with one line each, so that they can write themselves. */

/** Each letter in a box eight wide and twelve high: its strokes, and how wide it is. */
const GLYPHS: Readonly<Record<string, readonly [string, number]>> = {
  A: ["M0 12L4 0L8 12M1.8 7.6L6.4 7.3", 8],
  B: ["M1 0L1 12M1 .2Q7 0 6.4 3Q6 5.6 1.4 5.8Q8 6 7.3 9.2Q6.4 12.4 1 12", 7.4],
  C: ["M7.4 2Q4.6 -1 1.8 2.4Q-.4 6.4 1.7 10Q4.4 13.4 7.6 10.2", 7.6],
  D: ["M1 0L1.1 12M1 .2Q8.4 0 8 6Q7.6 12.4 1 12", 8],
  E: ["M6.8 .2L1 .4L1 11.8L7 11.6M1 5.9L5.6 5.7", 7],
  F: ["M7 .2L1 .4L1 12M1 6L5.8 5.7", 6.8],
  G: ["M7.4 2Q4.6 -1 1.8 2.4Q-.4 6.4 1.7 10Q4.4 13 7.6 10.4L7.6 6.8L4.8 6.9", 8],
  H: ["M1 0L1 12M7.4 0L7.4 12M1 6L7.4 5.8", 8],
  I: ["M1.4 0L1.4 12", 2.6],
  J: ["M5.4 0L5.4 9.4Q5 12.6 2.4 12Q.6 11.4 .6 9", 6],
  K: ["M1 0L1 12M7 .2L1.2 6.8M2.8 5.2L7.4 12", 7.4],
  L: ["M1 0L1 11.8L6.8 11.6", 6.6],
  M: ["M.6 12L1.4 0L5 8L8.6 0L9.4 12", 10],
  N: ["M1 12L1 0L7.4 12L7.4 0", 8.2],
  O: ["M4.4 0Q.2 .2 .4 6Q.6 12 4.4 12Q8.4 11.8 8.3 6Q8 -.2 4 .1", 8.6],
  P: ["M1 0L1 12M1 .2Q7.6 -.2 7.2 3.4Q6.8 6.8 1.2 6.6", 7],
  Q: ["M4.4 0Q.2 .2 .4 6Q.6 12 4.4 12Q8.4 11.8 8.3 6Q8 -.2 4 .1M5.6 8.8L8.8 12.8", 8.8],
  R: ["M1 0L1 12M1 .2Q7.6 -.2 7.1 3.2Q6.6 6.2 1.4 6.3L7.4 12", 7.6],
  S: ["M6.8 1.8Q4 -1 1.6 1.4Q.2 4 3.8 5.7Q8 7.6 6.6 10.4Q4 13.2 .6 10.4", 7.2],
  T: ["M0 .3L8 .1M4 .3L4 12", 7.8],
  U: ["M1 0L1 8Q1.2 12.2 4.2 12Q7.4 11.8 7.4 8L7.4 0", 8.2],
  V: ["M.2 0L4 12L7.8 0", 7.8],
  W: ["M.2 0L2.6 12L5.2 3.4L7.8 12L10.2 0", 10.2],
  X: ["M.6 0L7.4 12M7.4 0L.4 12", 7.6],
  Y: ["M.4 0L4 6L7.8 0M4 6L4 12", 7.8],
  Z: ["M.6 .3L7.2 .2L.4 11.8L7.6 11.6", 7.8],
  0: ["M4 0Q.4 .2 .5 6Q.6 12 4 12Q7.4 11.8 7.4 6Q7.2 0 4 0L2.6 9", 7.8],
  1: ["M.6 2.6L3 0L3 12", 4],
  2: ["M.8 2.6Q2 -.4 4.8 .2Q7.6 1.4 6 4.8L.6 11.8L7.4 11.6", 7.6],
  3: ["M.8 .4L6.8 .3L3.4 4.6Q7.6 4.8 7 8.8Q5.4 13.4 .6 11", 7.4],
  4: ["M5.6 12L5.6 0L.4 8.2L7.8 8", 7.8],
  5: ["M6.8 .3L1.6 .4L1.2 5Q7 3.4 7.2 7.8Q6.6 13.4 .6 11.4", 7.4],
  6: ["M6.4 .4Q.6 3 .7 8.4Q1.2 12.4 4.4 12Q7.8 10.8 6.8 7.4Q4.4 4.6 1 7.6", 7.6],
  7: ["M.6 .4L7.4 .2L2.8 12M2.4 6.2L6.4 6", 7.4],
  8: ["M4 5.6Q.4 4.4 1.4 1.8Q4 -1.4 6.6 1.6Q7.4 4.2 4 5.6Q-.4 7.4 1 10.4Q4 13.4 7 10.4Q8 7.4 4 5.6", 7.8],
  9: ["M7 4Q5.4 7 2 5.6Q-.4 3.4 2 .8Q5.6 -1 7 3.4Q7.4 8.6 3.4 12", 7.6],
  ".": ["M1 11.4L1.3 11.9", 2.6],
  ",": ["M1.6 11L.8 13.8", 2.8],
  "·": ["M1.6 6.4L2.2 6.6", 4],
  "'": ["M1.4 0L1 2.8", 2.4],
  "-": ["M.6 6.4L4.8 6.2", 5.4],
  "&": ["M7.6 12L2 3.6Q1.4 .4 4 .2Q6.4 .8 5 3.6L1.4 7.4Q-.2 11.4 3.4 12Q6.6 11.6 7.6 6.8", 8.2],
  "?": ["M.6 2.8Q1.6 -.4 4.6 .2Q7.4 1.6 5.4 4.6Q3.4 6.2 3.6 8.4M3.6 11.4L3.8 12", 6.6],
  "!": ["M1.4 0L1.3 8.4M1.3 11.4L1.4 12", 2.8],
  ":": ["M1.2 4L1.4 4.5M1.2 10.6L1.4 11", 2.6],
}; // prettier-ignore
const GAP = 2.3;
const SPACE = 5.2;
/** Never the same letter twice, and always the same line for the same words. */
const shiver = (i: number, k: number): number => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
export interface Written {
  /** For the `d` of one path. */
  d: string;
  wide: number;
}
export function write(text: string, seed = 1): Written {
  let x = 0;
  let d = "";
  const letters = [...text.toUpperCase().replaceAll("’", "'")];
  for (const [i, c] of letters.entries()) {
    const g = GLYPHS[c];
    if (!g) {
      x += SPACE;
      continue;
    }
    const k = i + seed * 31;
    const [size, turn, up] = [1 + shiver(k, 1) * 0.06, shiver(k, 2) * 0.05, shiver(k, 3) * 0.5];
    let odd = 0;
    d += g[0].replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => {
      const [px, py] = [Number(a), Number(b) - 6];
      const [w, v] = [shiver(k * 7 + odd, 4) * 0.22, shiver(k * 5 + odd, 5) * 0.22];
      odd++;
      return `${(x + (px * 1 - py * (turn - 0.12)) * size + w).toFixed(1)} ${(6 + up + (py + px * turn) * size + v).toFixed(1)}`; // prettier-ignore
    });
    x += g[1] * size + GAP;
  }
  return { d, wide: Math.max(1, x) };
}
/** Letters that the pen knows; everything else leaves a gap. */
export const knows = (c: string): boolean => c === " " || c.toUpperCase() in GLYPHS;
