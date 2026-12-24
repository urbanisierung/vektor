/** Invented adverts for the big screens: twelve pictures in one layer, portraits on top, then squares, then wide ones. No brands. */

/** x, y, wide, high in pixels of the 1024 layer, top left first. */
export type Cell = readonly [number, number, number, number];
const row = (n: number, y: number, w: number, h: number, per = 1024 / w): Cell[] =>
  Array.from({ length: n }, (_, i): Cell => [(i % per) * w, y + Math.floor(i / per) * h, w, h]);
export const TALL = row(4, 0, 256, 384);
export const SQUARE = row(4, 384, 256, 256);
export const WIDE = row(4, 640, 512, 192);

const INK = [
  "#ff2d55",
  "#ffb000",
  "#00c2ff",
  "#7a35ff",
  "#12d18e",
  "#ff5e00",
  "#0b2a8f",
  "#ff3fd0",
];

type Context = OffscreenCanvasRenderingContext2D;
/** Draws behind the word, in a picture `w` by `h`. */
type Ground = (c: Context, w: number, h: number, ink: string) => void;

const waves: Ground = (c, w, h, ink) => {
  c.fillStyle = ink;
  for (let k = 0; k < 4; k++) {
    c.globalAlpha = 0.45;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8)
      c.lineTo(x, h * (0.35 + k * 0.17) + Math.sin((x / w) * 9 + k * 2) * h * 0.08);
    c.lineTo(w, h);
    c.fill();
  }
};
const bars: Ground = (c, w, h, ink) => {
  c.fillStyle = ink;
  for (let i = 0; i < 9; i++) {
    const high = h * (0.15 + 0.7 * Math.abs(Math.sin(i * 1.9 + 0.6)));
    c.fillRect((i * w) / 9 + 3, h - high, w / 9 - 6, high);
  }
};
const discs: Ground = (c, w, h, ink) => {
  const r = Math.min(w, h);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? "#ffffff" : ink;
    c.globalAlpha = i % 2 ? 0.25 : 0.8;
    c.beginPath();
    c.arc(
      w * ((i * 0.37 + 0.1) % 1),
      h * ((i * 0.61 + 0.2) % 1),
      r * (0.12 + (i % 3) * 0.09),
      0,
      7,
    );
    c.fill();
  }
};
const rays: Ground = (c, w, h, ink) => {
  c.fillStyle = ink;
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(w / 2, h * 0.75);
    for (const a of [i, i + 0.5])
      c.lineTo(
        w / 2 + Math.cos((a / 12) * 6.283) * 999,
        h * 0.75 + Math.sin((a / 12) * 6.283) * 999,
      );
    c.fill();
  }
};
const stripes: Ground = (c, w, h, ink) => {
  c.fillStyle = ink;
  for (let x = -h; x < w; x += h / 3) {
    c.beginPath();
    c.moveTo(x, h);
    c.lineTo(x + h, 0);
    c.lineTo(x + h + h / 6, 0);
    c.lineTo(x + h / 6, h);
    c.fill();
  }
};

const GROUNDS = [waves, bars, discs, rays, stripes];
const WORDS = [
  "HELLO",
  "FLY",
  "NEW",
  "TONIGHT",
  "WOW",
  "GO",
  "SUNNY",
  "HOP",
  "DREAM",
  "YES",
  "UP",
  "SKY",
];

export function drawScreens(c: Context): void {
  c.textAlign = "center";
  c.textBaseline = "middle";
  [...TALL, ...SQUARE, ...WIDE].forEach(([x, y, w, h], i) => {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    const back = c.createLinearGradient(0, 0, w * 0.4, h);
    back.addColorStop(0, INK[(i * 3) % 8]!);
    back.addColorStop(1, INK[(i * 3 + 6) % 8]!);
    c.fillStyle = back;
    c.fillRect(0, 0, w, h);
    GROUNDS[i % 5]!(c, w, h, INK[(i * 3 + 3) % 8]!);
    c.globalAlpha = 1;
    const word = WORDS[i]!;
    c.font = "bold 100px sans-serif";
    const size = Math.min((100 * w * 0.8) / c.measureText(word).width, h * 0.45);
    c.font = `bold ${size}px sans-serif`;
    c.fillStyle = "#ffffff";
    c.shadowColor = "#000000";
    c.shadowOffsetY = 5;
    c.fillText(word, w / 2, h * 0.45);
    c.restore();
  });
}
