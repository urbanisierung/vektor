/**
 * Dial faces and papers, drawn with Canvas 2D into texture layers. The dials' layer is a sheet of 4 x 4 squares; the
 * bottom row is one strip for the compass card.
 */
import { needleAngle, type Scale, SCALES } from "./scales";

type Ctx = OffscreenCanvasRenderingContext2D;

/** Which square of the sheet. */
export const FACES = {
  airspeed: 0,
  altimeter: 1,
  turn: 2,
  heading: 3,
  vsi: 4,
  horizon: 5,
  rpm: 6,
  clock: 7,
  fuel: 8,
  oilTemperature: 9,
  oilPressure: 10,
  amps: 11,
} as const;
export type Face = keyof typeof FACES;

const INK = "#e9e4d4";
const BLACK = "#121211";
const RAD = Math.PI / 180;

/** A dial: centre 0, radius 100, twelve o'clock up. */
function text(c: Ctx, s: string, x: number, y: number, size: number, colour = INK): void {
  c.fillStyle = colour;
  c.font = `600 ${size}px "Arial Narrow", "DejaVu Sans Condensed", Arial, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(s, x, y);
}
const point = (angle: number, r: number): [number, number] => [
  Math.sin(angle) * r,
  -Math.cos(angle) * r,
];
function tick(c: Ctx, angle: number, from: number, to: number, width: number, colour = INK): void {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(...point(angle, from));
  c.lineTo(...point(angle, to));
  c.stroke();
}
function arc(c: Ctx, from: number, to: number, r: number, width: number, colour: string): void {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, from - Math.PI / 2, to - Math.PI / 2);
  c.stroke();
}
function ticks(c: Ctx, scale: Scale, from: number, to: number, step: number, major: number): void {
  const count = Math.round((to - from) / step);
  for (let i = 0; i <= count; i++) {
    const value = from + i * step;
    const big = Math.abs(value / major - Math.round(value / major)) < 1e-6;
    tick(c, needleAngle(scale, value), big ? 79 : 86, 95, big ? 3.6 : 1.8);
  }
}
function numbers(
  c: Ctx,
  scale: Scale,
  values: readonly number[],
  r: number,
  size: number,
  show: (v: number) => string = String,
): void {
  for (const v of values) {
    const [x, y] = point(needleAngle(scale, v), r);
    text(c, show(v), x, y, size);
  }
}

function small(c: Ctx, scale: Scale, name: string, unit: string, marks: [number, string][]): void {
  const at = (v: number): number => needleAngle(scale, v);
  const [low, high] = [scale[0]![0], scale.at(-1)![0]];
  for (let i = 0; i <= 8; i++)
    tick(c, at(low + ((high - low) * i) / 8), i % 4 ? 78 : 70, 90, i % 4 ? 3 : 5);
  for (const [v, s] of marks) {
    const [x, y] = point(at(v), 52);
    text(c, s, x, y, 28);
  }
  text(c, name, 0, 36, 30);
  text(c, unit, 0, 66, 22, "#b9b4a4");
}

const speed = (v: number): number => needleAngle(SCALES.airspeed, v);
const revs = (v: number): number => needleAngle(SCALES.rpm, v);

const DRAW: Record<Face, (c: Ctx) => void> = {
  airspeed(c) {
    arc(c, speed(42), speed(85), 82.5, 6, "#f2eee2");
    arc(c, speed(48), speed(129), 90, 9, "#2f9a4a");
    arc(c, speed(129), speed(163), 90, 9, "#e0b526");
    ticks(c, SCALES.airspeed, 40, 200, 5, 20);
    tick(c, speed(163), 76, 98, 5.5, "#d8301f");
    numbers(c, SCALES.airspeed, [40, 60, 80, 100, 120, 140, 160, 180, 200], 65, 19);
    text(c, "AIRSPEED", 0, -30, 14);
    text(c, "KNOTS", 0, 24, 14);
  },
  altimeter(c) {
    for (let i = 0; i < 50; i++) tick(c, i * 7.2 * RAD, i % 5 ? 87 : 80, 95, i % 5 ? 1.8 : 3.6);
    for (let i = 0; i < 10; i++) {
      const [x, y] = point(i * 36 * RAD, 66);
      text(c, String(i), x, y, 29);
    }
    text(c, "ALT", 0, -34, 17);
    text(c, "FEET", 0, -18, 13, "#b9b4a4");
    c.fillStyle = "#050505";
    c.fillRect(18, -10, 40, 20);
    c.strokeStyle = "#777";
    c.lineWidth = 2;
    c.strokeRect(18, -10, 40, 20);
    text(c, "29.92", 38, 1, 17);
  },
  turn(c) {
    for (const a of [-90, 90, -110, 110]) tick(c, a * RAD, 74, 94, 5);
    text(c, "L", -56, 42, 22);
    text(c, "R", 56, 42, 22);
    text(c, "TURN COORDINATOR", 0, -48, 15);
    text(c, "2 MIN", 0, 84, 15);
    text(c, "NO PITCH INFORMATION", 0, -30, 9, "#b9b4a4");
  },
  heading(c) {
    for (let d = 0; d < 360; d += 5) tick(c, d * RAD, d % 10 ? 89 : 83, 96, d % 10 ? 1.8 : 3);
    const names: Record<number, string> = { 0: "N", 90: "E", 180: "S", 270: "W" };
    for (let d = 0; d < 360; d += 30) {
      c.save();
      c.rotate(d * RAD);
      text(c, names[d] ?? String(d / 10), 0, -67, d % 90 ? 21 : 28);
      c.restore();
    }
  },
  vsi(c) {
    ticks(c, SCALES.vsi, -2000, 2000, 100, 500);
    numbers(c, SCALES.vsi, [-1500, -1000, -500, 0, 500, 1000, 1500], 63, 24, (v) =>
      String(Math.abs(v) / 100),
    );
    numbers(c, SCALES.vsi, [2000], 63, 24, () => "20");
    text(c, "VERTICAL", -4, -22, 10);
    text(c, "SPEED", -4, -11, 10);
    text(c, "100 FT/MIN", -2, 20, 10, "#b9b4a4");
    text(c, "UP", -38, -24, 15);
    text(c, "DN", -38, 24, 15);
  },
  horizon() {},
  rpm(c) {
    arc(c, revs(2100), revs(2450), 90, 9, "#2f9a4a");
    ticks(c, SCALES.rpm, 0, 3500, 100, 500);
    tick(c, revs(2700), 76, 98, 5.5, "#d8301f");
    numbers(c, SCALES.rpm, [0, 500, 1000, 1500, 2000, 2500, 3000, 3500], 62, 22, (v) =>
      String(v / 100),
    );
    text(c, "RPM", 0, -24, 22);
    text(c, "x 100", 0, -6, 13, "#b9b4a4");
    c.fillStyle = "#050505";
    c.fillRect(-30, 30, 60, 18);
    text(c, "1 8 4 6 2", 0, 40, 14);
  },
  clock(c) {
    for (let i = 0; i < 60; i++) tick(c, i * 6 * RAD, i % 5 ? 90 : 80, 96, i % 5 ? 2 : 6);
    for (let i = 1; i <= 12; i++) {
      const [x, y] = point(i * 30 * RAD, 61);
      text(c, String(i), x, y, 27);
    }
    text(c, "QUARTZ", 0, 26, 13, "#b9b4a4");
  },
  fuel: (c) =>
    small(c, SCALES.fuel, "FUEL", "GAL", [
      [0, "E"],
      [0.5, "\u00bd"],
      [1, "F"],
    ]),
  oilTemperature(c) {
    arc(
      c,
      needleAngle(SCALES.oilTemperature, 50),
      needleAngle(SCALES.oilTemperature, 110),
      86,
      8,
      "#2f9a4a",
    );
    small(c, SCALES.oilTemperature, "OIL T", "\u00b0C", [
      [30, "30"],
      [70, "70"],
      [110, "110"],
    ]);
  },
  oilPressure(c) {
    arc(
      c,
      needleAngle(SCALES.oilPressure, 2),
      needleAngle(SCALES.oilPressure, 6),
      86,
      8,
      "#2f9a4a",
    );
    small(c, SCALES.oilPressure, "OIL P", "BAR", [
      [0, "0"],
      [4, "4"],
      [8, "8"],
    ]);
  },
  amps: (c) =>
    small(c, SCALES.amps, "AMP", "DC", [
      [-30, "-30"],
      [0, "0"],
      [30, "+30"],
    ]),
};

/** Sky above, ground below, over 180 degrees each way: the card of the artificial horizon. */
function horizonCard(c: Ctx): void {
  const sky = c.createLinearGradient(0, -128, 0, 0);
  sky.addColorStop(0, "#1f4f86");
  sky.addColorStop(1, "#5c9fd6");
  c.fillStyle = sky;
  c.fillRect(-128, -128, 256, 128);
  const ground = c.createLinearGradient(0, 0, 0, 128);
  ground.addColorStop(0, "#8a5a30");
  ground.addColorStop(1, "#3d2615");
  c.fillStyle = ground;
  c.fillRect(-128, 0, 256, 128);
  c.fillStyle = "#f4f0e4";
  c.fillRect(-128, -1.5, 256, 3);
  // 256 px for 180 degrees of latitude.
  for (let p = -30; p <= 30; p += 5) {
    if (p === 0) continue;
    const y = (-p * 256) / 180;
    const half = p % 10 ? 9 : 22;
    c.fillRect(-half, y - 1, half * 2, 2);
    if (p % 10 === 0) {
      text(c, String(Math.abs(p)), -32, y, 12);
      text(c, String(Math.abs(p)), 32, y, 12);
    }
  }
}

/** The strip of the magnetic compass: heading `d` at `(-d / 360) mod 1` of the width, since the card turns under the glass. */
function compass(c: Ctx): void {
  c.fillStyle = "#1a1812";
  c.fillRect(0, 768, 1024, 256);
  const names: Record<number, string> = { 0: "N", 90: "E", 180: "S", 270: "W" };
  for (let d = 0; d < 360; d += 5) {
    const x = (((360 - d) % 360) / 360) * 1024;
    for (const at of [x, x + 1024]) {
      c.fillStyle = "#efe6c2";
      c.fillRect(at - 2, 780, 4, d % 10 ? 40 : 66);
      if (d % 30 === 0) {
        c.save();
        c.translate(at, 935);
        c.scale(0.62, 1);
        text(c, names[d] ?? String(d / 10), 0, 0, 120, "#efe6c2");
        c.restore();
      }
    }
  }
}

export function drawDials(c: Ctx): void {
  c.fillStyle = BLACK;
  c.fillRect(0, 0, 1024, 1024);
  for (const [name, cell] of Object.entries(FACES) as [Face, number][]) {
    c.save();
    c.beginPath();
    c.rect((cell % 4) * 256, Math.floor(cell / 4) * 256, 256, 256);
    c.clip();
    c.translate((cell % 4) * 256 + 128, Math.floor(cell / 4) * 256 + 128);
    if (name === "horizon") horizonCard(c);
    else {
      c.scale(1.26, 1.26);
      DRAW[name](c);
    }
    c.restore();
  }
  compass(c);
}

/** A folded sectional chart of nobody's country. The top left quarter of its layer. */
export function drawChart(c: Ctx): void {
  c.fillStyle = "#d9ceb0";
  c.fillRect(0, 0, 1024, 1024);
  // Water and built-up land.
  c.fillStyle = "#a9c6cf";
  c.beginPath();
  c.moveTo(0, 300);
  c.bezierCurveTo(300, 250, 280, 620, 560, 560);
  c.bezierCurveTo(800, 520, 760, 900, 1024, 820);
  c.lineTo(1024, 1024);
  c.lineTo(0, 1024);
  c.fill();
  c.fillStyle = "#e3c65a";
  for (const [x, y, r] of [
    [640, 250, 130],
    [180, 160, 70],
    [430, 420, 50],
  ] as const) {
    c.beginPath();
    c.ellipse(x, y, r, r * 0.6, 0.5, 0, 7);
    c.fill();
  }
  c.strokeStyle = "rgba(90,70,60,0.35)";
  c.lineWidth = 3;
  for (let i = 0; i < 1024; i += 128) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i + 30, 1024);
    c.moveTo(0, i);
    c.lineTo(1024, i - 20);
    c.stroke();
  }
  c.strokeStyle = "#8c3c78";
  c.lineWidth = 7;
  for (const [x, y] of [
    [660, 260],
    [300, 700],
  ] as const) {
    c.beginPath();
    c.arc(x, y, 190, 0, 7);
    c.stroke();
    c.lineWidth = 16;
    c.beginPath();
    c.moveTo(x - 50, y + 20);
    c.lineTo(x + 50, y - 20);
    c.stroke();
    c.lineWidth = 7;
  }
  c.strokeStyle = "#c2321f";
  c.lineWidth = 9;
  c.setLineDash([40, 18]);
  c.beginPath();
  c.moveTo(120, 900);
  c.lineTo(660, 260);
  c.lineTo(900, 90);
  c.stroke();
  c.setLineDash([]);
  c.font = "bold 40px Arial";
  c.fillStyle = "#33415c";
  c.textAlign = "left";
  c.fillText("HARBOR FIELD 118.3", 560, 340);
  c.fillText("MEADOW 122.8", 180, 780);
  c.fillStyle = "#2b2b2b";
  c.fillRect(0, 0, 1024, 90);
  text(c, "SECTIONAL  \u00b7  NEW YORK  \u00b7  1:500 000", 512, 46, 52, "#e8dfc0");
  // Creases where it was folded.
  for (const x of [340, 690]) {
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.fillRect(x, 0, 5, 1024);
    c.fillStyle = "rgba(60,40,20,0.25)";
    c.fillRect(x + 5, 0, 7, 1024);
  }
}
