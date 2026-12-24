/** Little marker drawings that somebody added during the meeting. */
import { between } from "../random";
import type { Ctx, Random } from "../types";
import { write } from "./hand";
import type { Box } from "./kit";
import { INKS, scribble } from "./stock";
import { arrow, type Sketch } from "./whiteboard";

const [BLACK, BLUE, RED, GREEN] = INKS;
type XY = [number, number];

/** Strokes in a 100 x 100 square that fits the area. */
function square(c: Ctx, area: Box, random: Random) {
  const s = Math.min(area.width, area.height) / 100;
  const at = (x: number, y: number): XY => [
    area.x + (area.width - 100 * s) / 2 + x * s,
    area.y + (area.height - 100 * s) / 2 + y * s,
  ];
  const o = (colour: string, width = 1.5) => ({ colour, width: width * s, wobble: s, random });
  const line = (colour: string, ...p: XY[]) =>
    scribble(
      c,
      p.map(([x, y]) => at(x, y)),
      o(colour),
    );
  const ring = (colour: string, x: number, y: number, rx: number, ry = rx) =>
    line(
      colour,
      ...Array.from({ length: 12 }, (_, i): XY => [
        x + Math.cos(i * 0.62) * rx,
        y + Math.sin(i * 0.62) * ry,
      ]),
    );
  const word = (text: string, x: number, y: number, size: number, colour: string = BLACK) => {
    const [px, py] = at(x, y);
    write(c, text, {
      hand: "marker",
      random,
      x: px,
      y: py,
      size: size * s,
      align: "center",
      color: colour,
    });
  };
  const to = (colour: string, from: XY, end: XY) =>
    arrow(c, at(...from), at(...end), { colour, random, width: 1.5 * s });
  return { line, ring, word, to };
}

function toast(p: ReturnType<typeof square>) {
  p.line(BLACK, [28, 54], [28, 24]);
  p.line(BLACK, [28, 24], [20, 14], [30, 4], [50, 2], [70, 4], [80, 14], [72, 24]);
  p.line(BLACK, [72, 24], [72, 54]);
  p.line(BLACK, [72, 54], [28, 54]);
  for (const x of [42, 58]) p.ring(BLUE, x, 26, 2);
  p.line(RED, [40, 40], [50, 36], [60, 40]);
}

export const crumbs: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  toast(p);
  for (let i = 0; i < 46; i++) {
    const [x, y] = [between(random, 8, 92), 62 + between(random, 0, 34) * random()];
    p.line(i % 3 ? BLUE : RED, [x, y], [x + 1.5, y + 1]);
  }
  p.to(RED, [88, 30], [80, 66]);
  p.word("!!", 90, 16, 12, RED);
};

export const pizza: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLACK, [12, 16], [50, 92], [88, 16]);
  p.line(RED, [12, 16], [30, 8], [50, 6], [70, 8], [88, 16]);
  for (const [x, y] of [
    [36, 28],
    [60, 24],
    [50, 48],
    [44, 66],
    [62, 40],
  ] as const)
    p.ring(RED, x, y, 5);
  p.word("priority!", 78, 72, 8, GREEN);
};

export const flower: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  for (let i = 0; i < 6; i++)
    p.ring(RED, 50 + Math.cos(i * 1.05) * 14, 30 + Math.sin(i * 1.05) * 14, 9);
  p.ring(BLACK, 50, 30, 6);
  p.line(GREEN, [50, 52], [48, 72], [52, 94]);
  p.line(GREEN, [49, 74], [34, 66], [32, 76], [49, 80]);
};

export const darkMode: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.ring(BLACK, 40, 40, 26);
  p.line(BLACK, [44, 14], [30, 24], [26, 40], [32, 56], [46, 66]);
  for (let y = 20; y < 62; y += 6) p.line(BLACK, [16 + Math.abs(y - 40) / 3, y], [28, y + 4]);
  p.to(RED, [66, 58], [88, 82]);
  p.to(RED, [88, 82], [56, 88]);
  p.word("again!", 76, 14, 10, RED);
};

export const robot: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLACK, [28, 20], [72, 20], [72, 56], [28, 56], [28, 20]);
  p.line(BLACK, [50, 20], [50, 8]);
  p.ring(RED, 50, 6, 3);
  for (const x of [40, 60]) p.ring(BLUE, x, 34, 4);
  p.line(BLACK, [38, 45], [50, 50], [62, 45]);
  p.line(BLACK, [36, 56], [36, 88]);
  p.line(BLACK, [64, 56], [64, 88]);
  p.word("✓", 86, 48, 22, GREEN);
};

export const lock: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLACK, [24, 46], [76, 46], [76, 90], [24, 90], [24, 46]);
  p.line(BLACK, [34, 46], [34, 22], [50, 10], [66, 22], [66, 34]);
  p.ring(BLACK, 50, 64, 5);
  p.line(BLACK, [50, 69], [50, 79]);
  p.to(RED, [6, 24], [30, 62]);
  p.word("me", 8, 8, 10, RED);
};

export const rocket: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLUE, [50, 6], [64, 28], [64, 66], [36, 66], [36, 28], [50, 6]);
  p.ring(BLUE, 50, 36, 8);
  p.line(BLUE, [36, 50], [22, 72], [36, 66]);
  p.line(BLUE, [64, 50], [78, 72], [64, 66]);
  p.line(RED, [40, 70], [44, 90], [50, 76], [56, 94], [60, 70]);
  p.word("€38", 86, 24, 10, GREEN);
};

/** Step three: a large cloud, many arrows in, one question mark out. */
export const cloud: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(
    BLUE,
    [30, 62],
    [18, 56],
    [20, 42],
    [32, 38],
    [36, 26],
    [52, 24],
    [60, 32],
    [74, 30],
    [80, 44],
    [72, 50],
    [76, 62],
    [60, 66],
    [50, 60],
    [40, 68],
    [30, 62],
  );
  for (const [from, end] of [
    [
      [2, 14],
      [22, 36],
    ],
    [
      [0, 52],
      [15, 51],
    ],
    [
      [10, 88],
      [30, 70],
    ],
    [
      [50, 0],
      [48, 19],
    ],
    [
      [98, 8],
      [78, 28],
    ],
  ] as const)
    p.to(BLACK, [...from], [...end]);
  p.to(RED, [70, 66], [84, 82]);
  p.word("?", 92, 76, 20, RED);
  p.word("DO NOT WIPE (2019)", 46, 92, 6.5, RED);
};

/** Idea number three, fully worked out. */
export const pint: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLACK, [28, 26], [32, 92], [68, 92], [72, 26], [28, 26]);
  p.line(BLACK, [70, 38], [86, 42], [84, 64], [70, 70]);
  p.line(BLUE, [28, 26], [32, 16], [44, 20], [50, 10], [62, 18], [72, 14], [72, 26]);
  for (const x of [42, 52, 61]) p.line(RED, [x, 40], [x + 1, 80]);
  p.word("!", 88, 12, 16, RED);
};

/** Chad draws the crowd, and then the measurement. */
export const stadium: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.ring(BLACK, 50, 30, 40, 16);
  p.ring(BLUE, 50, 30, 24, 8);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    p.ring(RED, 50 + Math.cos(a) * 32, 30 + Math.sin(a) * 12, 1.4);
  }
  p.line(BLACK, [12, 62], [12, 94], [90, 94]);
  p.line(RED, [14, 92], [34, 88], [52, 78], [88, 56]);
  p.to(RED, [76, 63], [90, 54]);
  p.word("?!", 26, 70, 13, BLUE);
};

export const bell: Sketch = (c, area, random) => {
  const p = square(c, area, random);
  p.line(BLACK, [22, 66], [30, 58], [32, 34], [40, 22], [50, 19], [60, 22], [68, 34]);
  p.line(BLACK, [68, 34], [70, 58], [78, 66], [22, 66]);
  p.ring(BLACK, 50, 73, 6);
  for (const d of [-1, 1]) {
    p.line(RED, [50 + d * 34, 26], [50 + d * 42, 20]);
    p.line(RED, [50 + d * 36, 40], [50 + d * 46, 40]);
  }
  p.word("x 4112", 50, 90, 12, BLUE);
};
