/** The rug's picture: a country seen from above, in the colours of wool. Drawn once, for the surface and for its tufts. */
import { SIZE } from "@vektor/shell/surfaces";

type Ctx = OffscreenCanvasRenderingContext2D;

const CREAM = "#e6d8ba";
const SAGE = "#aab394";
const MOSS = "#8d9a7c";
const OCHRE = "#d8b777";
const CLAY = "#c98a70";
const SKY = "#9db7c1";
const DEEP = "#7391a1";
const SAND = "#dcc295";
const NIGHT = "#5d6a7c";

/** A closed soft shape through points, 0..1 across the inner field. */
function blob(c: Ctx, points: readonly (readonly [number, number])[], colour: string): void {
  const n = points.length;
  const at = (i: number): readonly [number, number] => points[((i % n) + n) % n]!;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
    if (i === 0) c.moveTo((at(-1)[0] + a[0]) / 2, (at(-1)[1] + a[1]) / 2);
    c.quadraticCurveTo(a[0], a[1], middle[0], middle[1]);
  }
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

/** Top left is x and z least. Everything in the unit square of the inner field. */
function country(c: Ctx): void {
  c.fillStyle = SAGE;
  c.fillRect(-0.1, -0.1, 1.2, 1.2);
  blob(
    c,
    [
      [-0.1, -0.1],
      [0.42, -0.1],
      [0.36, 0.2],
      [0.22, 0.26],
      [0.16, 0.42],
      [-0.1, 0.46],
    ],
    MOSS,
  );
  blob(
    c,
    [
      [0.62, -0.1],
      [1.1, -0.1],
      [1.1, 0.4],
      [0.86, 0.34],
      [0.8, 0.16],
      [0.66, 0.12],
    ],
    OCHRE,
  );
  blob(
    c,
    [
      [0.74, -0.1],
      [1.1, -0.1],
      [1.1, 0.2],
      [0.95, 0.2],
      [0.9, 0.05],
    ],
    CLAY,
  );
  blob(
    c,
    [
      [-0.1, 0.66],
      [0.14, 0.62],
      [0.26, 0.78],
      [0.42, 0.84],
      [0.44, 1.1],
      [-0.1, 1.1],
    ],
    SAND,
  );
  blob(
    c,
    [
      [-0.1, 0.82],
      [0.12, 0.8],
      [0.2, 0.94],
      [0.24, 1.1],
      [-0.1, 1.1],
    ],
    CREAM,
  );
  blob(
    c,
    [
      [0.7, 0.62],
      [0.86, 0.56],
      [1.1, 0.62],
      [1.1, 1.1],
      [0.72, 1.1],
      [0.64, 0.86],
    ],
    MOSS,
  );
  // The river, from the hills to the lake.
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [wide, colour] of [
    [0.085, CREAM],
    [0.06, SKY],
    [0.022, DEEP],
  ] as const) {
    c.lineWidth = wide;
    c.strokeStyle = colour;
    c.beginPath();
    c.moveTo(0.52, -0.1);
    c.bezierCurveTo(0.5, 0.2, 0.7, 0.24, 0.6, 0.44);
    c.bezierCurveTo(0.52, 0.6, 0.34, 0.5, 0.3, 0.62);
    c.stroke();
  }
  blob(
    c,
    [
      [0.24, 0.52],
      [0.4, 0.5],
      [0.5, 0.6],
      [0.46, 0.74],
      [0.32, 0.76],
      [0.2, 0.66],
    ],
    CREAM,
  );
  blob(
    c,
    [
      [0.26, 0.55],
      [0.39, 0.53],
      [0.47, 0.61],
      [0.44, 0.71],
      [0.33, 0.73],
      [0.23, 0.65],
    ],
    SKY,
  );
  blob(
    c,
    [
      [0.3, 0.59],
      [0.38, 0.57],
      [0.43, 0.63],
      [0.4, 0.69],
      [0.33, 0.69],
    ],
    DEEP,
  );
  // Hills as rings, woods and fields as dots and stripes.
  for (const [x, y, r] of [
    [0.12, 0.16, 0.12],
    [0.88, 0.8, 0.13],
    [0.7, 0.42, 0.07],
  ] as const)
    for (const [k, colour] of [
      [1, CREAM],
      [0.76, OCHRE],
      [0.5, CLAY],
      [0.24, CREAM],
    ] as const) {
      c.beginPath();
      c.ellipse(x, y, r * k, r * k * 1.38, 0.2, 0, Math.PI * 2);
      c.fillStyle = colour;
      c.fill();
    }
  c.fillStyle = NIGHT;
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    const r = 0.012 * Math.sqrt(i) + 0.01;
    c.beginPath();
    c.ellipse(0.33 + Math.cos(a) * r * 1.6, 0.13 + Math.sin(a) * r * 1.9, 0.008, 0.011, 0, 0, 7);
    c.fill();
  }
  c.save();
  c.translate(0.84, 0.13);
  c.rotate(0.35);
  c.fillStyle = CREAM;
  for (let i = 0; i < 6; i++) c.fillRect(-0.09, -0.08 + i * 0.03, 0.18, 0.012);
  c.restore();
  c.save();
  c.translate(0.56, 0.92);
  c.rotate(-0.2);
  c.fillStyle = OCHRE;
  for (let i = 0; i < 5; i++) c.fillRect(-0.08, -0.05 + i * 0.026, 0.16, 0.012);
  c.restore();
}

export function drawRug(c: Ctx): void {
  c.save();
  c.scale(SIZE, SIZE);
  c.fillStyle = CREAM;
  c.fillRect(0, 0, 1, 1);
  const [bx, by] = [0.05, 0.068];
  c.save();
  c.beginPath();
  c.rect(bx, by, 1 - 2 * bx, 1 - 2 * by);
  c.clip();
  c.translate(bx, by);
  c.scale(1 - 2 * bx, 1 - 2 * by);
  country(c);
  c.restore();
  // The border: a stripe and triangles, as looms make them.
  c.strokeStyle = CLAY;
  c.lineWidth = 0.007;
  c.strokeRect(bx, by, 1 - 2 * bx, 1 - 2 * by);
  c.fillStyle = NIGHT;
  const step = 1 / 44;
  for (let i = 1; i < 43; i++) {
    for (const [y, s] of [
      [by * 0.24, 1],
      [1 - by * 0.24, -1],
    ] as const) {
      c.beginPath();
      c.moveTo(i * step, y);
      c.lineTo((i + 1) * step, y);
      c.lineTo((i + 0.5) * step, y + s * by * 0.44);
      c.fill();
    }
  }
  const down = 1 / 32;
  c.fillStyle = OCHRE;
  for (let i = 2; i < 30; i++)
    for (const [x, s] of [
      [bx * 0.24, 1],
      [1 - bx * 0.24, -1],
    ] as const) {
      c.beginPath();
      c.moveTo(x, i * down);
      c.lineTo(x, (i + 1) * down);
      c.lineTo(x + s * bx * 0.44, (i + 0.5) * down);
      c.fill();
    }
  c.restore();
}
