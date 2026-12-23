/** Paper itself, what lands on it, and printed type on it. All in millimetres. */
import { between, pick } from "../random";
import type { Ctx, Random } from "../types";
import { penLine, smooth } from "./hand";

/** Never flat: a tint, soft unevenness, grain and fibres. */
export function paper(c: Ctx, width: number, height: number, colour: string, random: Random) {
  c.fillStyle = colour;
  c.fillRect(0, 0, width, height);
  const span = Math.max(width, height);
  for (let i = 0; i < 9; i++)
    blotch(c, random() * width, random() * height, between(random, 0.15, 0.5) * span, {
      colour: i % 2 ? "255,255,250" : "120,100,70",
      alpha: between(random, 0.03, 0.08),
    });
  const specks = Math.min(5000, Math.ceil((width * height) / 9));
  const grain = Math.max(0.22, span / 900);
  for (let i = 0; i < specks; i++) {
    c.fillStyle = random() < 0.55 ? "rgba(90,70,40,0.11)" : "rgba(255,255,255,0.2)";
    const long = random() < 0.12 ? between(random, 3, 7) : 1;
    c.fillRect(random() * width, random() * height, grain * long, grain);
  }
}

/** A soft round patch, "r,g,b" fading to nothing. */
export function blotch(
  c: Ctx,
  x: number,
  y: number,
  radius: number,
  o: { colour: string; alpha: number },
) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${o.colour},${o.alpha})`);
  g.addColorStop(1, `rgba(${o.colour},0)`);
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A light from one side: transparent to "r,g,b,a" across the rectangle. */
export function shade(
  c: Ctx,
  box: [number, number, number, number],
  from: string,
  to: string,
  across = false,
) {
  const [x, y, w, h] = box;
  const g = c.createLinearGradient(x, y, across ? x + w : x, across ? y : y + h);
  g.addColorStop(0, `rgba(${from})`);
  g.addColorStop(1, `rgba(${to})`);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}

/** The mark a wet mug leaves: a broken ring with a darker rim, and a drip. */
export function coffeeRing(c: Ctx, x: number, y: number, r: number, random: Random) {
  c.save();
  c.lineCap = "round";
  const start = random() * 6;
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = `rgba(120,70,25,${between(random, 0.1, 0.24)})`;
    c.lineWidth = r * (i ? between(random, 0.02, 0.06) : 0.14);
    c.beginPath();
    const from = start + between(random, 0, 1.5);
    const rr = r * between(random, 0.97, 1.03);
    c.ellipse(x, y, rr, rr * 0.97, 0, from, from + between(random, 2.5, 5.8));
    c.stroke();
  }
  blotch(c, x + r * 1.2, y + r * 0.5, r * 0.16, { colour: "120,70,25", alpha: 0.45 });
  c.restore();
}

/** A wobbly pen line through points, smoothed. */
export function scribble(
  c: Ctx,
  points: readonly (readonly [number, number])[],
  o: { colour: string; width: number; wobble?: number; random: Random },
) {
  const w = o.wobble ?? o.width * 0.6;
  c.save();
  c.strokeStyle = o.colour;
  c.lineCap = c.lineJoin = "round";
  const shaken = points.map(([x, y]): [number, number] => [
    x + between(o.random, -w, w),
    y + between(o.random, -w, w),
  ]);
  penLine(c, smooth(shaken, 8), o.width, 0.2, o.random);
  c.restore();
}

/** A translucent strip of sticky tape. */
export function tape(c: Ctx, x: number, y: number, length: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = "rgba(225,212,160,0.55)";
  c.fillRect(-length / 2, -length * 0.17, length, length * 0.34);
  c.fillStyle = "rgba(255,255,255,0.3)";
  c.fillRect(-length / 2, -length * 0.12, length, length * 0.06);
  c.restore();
}

export interface Type {
  family?: "sans-serif" | "serif" | "monospace";
  bold?: boolean;
  italic?: boolean;
}
const fontOf = (size: number, t: Type) =>
  `${t.italic ? "italic " : ""}${t.bold ? "bold " : ""}${size}px ${t.family ?? "sans-serif"}`;

/** Measured large and scaled down, so that lines break the same at every resolution. */
export function widthOf(c: Ctx, text: string, size: number, t: Type = {}): number {
  c.font = fontOf(100, t);
  return (c.measureText(text).width * size) / 100;
}

export interface Print extends Type {
  colour?: string;
  align?: "left" | "center" | "right";
  /** Squeezes, then shrinks, to stay inside. */
  within?: number;
}
/** One printed line on its baseline; returns the size it was set in. */
export function print(c: Ctx, text: string, x: number, y: number, size: number, p: Print = {}) {
  const wide = p.within ? widthOf(c, text, size, p) : 0;
  const set = p.within && wide > p.within ? (size * p.within) / wide : size;
  c.font = fontOf(set, p);
  c.fillStyle = p.colour ?? "#1c1d20";
  c.textAlign = p.align ?? "left";
  c.textBaseline = "alphabetic";
  c.fillText(text, x, y);
  return set;
}

export function lines(c: Ctx, text: string, size: number, width: number, t: Type = {}): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const out: string[] = [];
    let line = "";
    for (const word of paragraph.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (line && widthOf(c, longer, size, t) > width) {
        out.push(line);
        line = word;
      } else line = longer;
    }
    return [...out, line];
  });
}

/** Printed, wrapped text as large as fits the box, centred in it. */
export function headline(
  c: Ctx,
  text: string,
  box: { x: number; y: number; width: number; height: number },
  most: number,
  p: Print = {},
) {
  let size = most;
  let set = lines(c, text, size, box.width, p);
  const fits = () =>
    set.length * size * 1.18 <= box.height && set.every((l) => widthOf(c, l, size, p) <= box.width);
  while (size > 1 && !fits()) set = lines(c, text, (size *= 0.93), box.width, p);
  const top = box.y + (box.height - set.length * size * 1.18) / 2;
  const x = p.align === "left" ? box.x : box.x + box.width / 2;
  set.forEach((l, i) =>
    print(c, l, x, top + size * (0.92 + i * 1.18), size, { align: "center", ...p }),
  );
}

/** Our company's mark: a slice of toast with steam. */
export function toastMark(c: Ctx, x: number, y: number, size: number, ink = "#7a4213") {
  c.save();
  c.translate(x, y);
  c.scale(size / 20, size / 20);
  c.beginPath();
  c.moveTo(3, 20);
  c.lineTo(3, 10);
  c.bezierCurveTo(-1, 9, 0, 3, 6, 3);
  c.bezierCurveTo(9, 1.5, 11, 1.5, 14, 3);
  c.bezierCurveTo(20, 3, 21, 9, 17, 10);
  c.lineTo(17, 20);
  c.closePath();
  c.fillStyle = "#f1c77e";
  c.fill();
  c.lineWidth = 1.8;
  c.lineJoin = "round";
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = ink;
  for (const dx of [7.5, 12.5]) c.fillRect(dx - 0.8, 9.5, 1.6, 2.2);
  c.beginPath();
  c.arc(10, 13.5, 3, 0.2, Math.PI - 0.2);
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
}

export const INKS = ["#1b1c20", "#1d3f9e", "#b3231b", "#19713a"] as const;
export const ink = (random: Random): string => pick(random, INKS);
