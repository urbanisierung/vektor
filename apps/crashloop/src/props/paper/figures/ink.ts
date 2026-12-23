/** The house style: bold ink of varying weight, flat colour with a shade and a highlight. */
import type { Ctx, Random } from "../../types";

export type Pt = readonly [number, number];
export const INK = "#1d1a22";
export const PAPER_WHITE = "#fffdf6";
/** The colours of the house. */
export const HUE = {
  red: "#e2543f",
  orange: "#f08a35",
  yellow: "#f7c53d",
  green: "#6cab5a",
  teal: "#3f9f9a",
  blue: "#4a7fc4",
  navy: "#2f416b",
  violet: "#8a67b0",
  pink: "#ee8aa6",
  brown: "#9c6b43",
  tan: "#d99f5c",
  cream: "#f8e6bb",
  grey: "#9aa2ad",
  steel: "#c3ccd6",
  dark: "#484654",
  white: "#f7f5ef",
  skin: "#f1c29a",
} as const;

export function ellipse(x: number, y: number, rx: number, ry = rx, from = 0, to = 1): Pt[] {
  const n = 48;
  const whole = to - from >= 1;
  return Array.from({ length: whole ? n : n + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const;
  });
}

/** A smooth line through the points (Catmull-Rom). */
export function smooth(p: readonly Pt[], closed = true, steps = 10): Pt[] {
  const n = p.length;
  const at = (i: number) => p[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  const out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([mix(0), mix(1)]);
    }
  }
  if (!closed) out.push(at(n - 1));
  return out;
}

export function rrect(x: number, y: number, w: number, h: number, r = 3): Pt[] {
  const k = Math.min(r, w / 2, h / 2);
  const corner = (cx: number, cy: number, from: number) =>
    ellipse(cx, cy, k, k, from, from + 0.25).filter((_, i) => i % 6 === 0);
  return [
    ...corner(x + w - k, y + k, 0.75),
    ...corner(x + w - k, y + h - k, 0),
    ...corner(x + k, y + h - k, 0.25),
    ...corner(x + k, y + k, 0.5),
  ];
}

function trace(c: Ctx, p: readonly Pt[], closed = true): void {
  c.beginPath();
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
}

/** Drawing with one pen: `w` is the weight of the outline in the units of the canvas. */
export class Pen {
  constructor(
    readonly c: Ctx,
    readonly random: Random,
    public w = 1.5,
  ) {}

  /** A line that swells and thins, heavier on the side away from the light. */
  line(p: readonly Pt[], width = this.w, color = INK, closed = false): void {
    const { c } = this;
    const phase = this.random() * 6.3;
    c.strokeStyle = color;
    c.lineCap = "round";
    c.lineJoin = "round";
    const n = closed ? p.length : p.length - 1;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const a = p[i]!;
      const b = p[(i + 1) % p.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length === 0) continue;
      const down = closed ? (b[0] - a[0] > 0 ? -0.12 : 0.18) : 0;
      // Cut long straight runs so that they swell too.
      const parts = Math.max(1, Math.ceil(length / 4));
      for (let k = 0; k < parts; k++) {
        c.lineWidth = width * (1 + 0.22 * Math.sin(run / 11 + phase) + down);
        c.beginPath();
        c.moveTo(a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts);
        c.lineTo(
          a[0] + ((b[0] - a[0]) * (k + 1)) / parts,
          a[1] + ((b[1] - a[1]) * (k + 1)) / parts,
        );
        c.stroke();
        run += length / parts;
      }
    }
  }

  flat(p: readonly Pt[], color: string): void {
    trace(this.c, p);
    this.c.fillStyle = color;
    this.c.fill();
  }

  /** A solid thing: colour, shade on the lower right, a gleam on the upper left, ink around. */
  form(
    p: readonly Pt[],
    color: string,
    o: { shade?: number; flat?: boolean; w?: number } = {},
  ): void {
    const { c } = this;
    this.flat(p, color);
    if (!o.flat) {
      const xs = p.map((q) => q[0]);
      const ys = p.map((q) => q[1]);
      const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const d = o.shade ?? Math.min(7, size * 0.16);
      const crescent = (dx: number, dy: number, tone: string) => {
        c.save();
        trace(c, p);
        c.clip();
        c.beginPath();
        c.rect(-1000, -1000, 3000, 3000);
        p.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
        c.closePath();
        c.fillStyle = tone;
        c.fill("evenodd");
        c.restore();
      };
      crescent(-d, -d * 0.7, "rgba(60,20,70,0.22)");
      crescent(d * 0.55, d * 0.55, "rgba(255,255,255,0.38)");
    }
    this.line(p, o.w ?? this.w, INK, true);
  }

  dot(x: number, y: number, r: number, color = INK): void {
    this.flat(ellipse(x, y, r), color);
  }

  /** An arm, leg, tail or cable: a fat line with ink around it. */
  limb(p: readonly Pt[], width: number, color = INK): void {
    const path = p.length > 2 ? smooth(p, false) : p;
    const { c } = this;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const [tone, size] of [
      [INK, width + this.w * 1.8],
      [color, width],
    ] as const) {
      trace(c, path, false);
      c.strokeStyle = tone;
      c.lineWidth = size;
      c.stroke();
    }
  }

  /** Text that fits `width`, centred on x, its baseline at y. */
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    o: { width?: number; color?: string; font?: string; weight?: number } = {},
  ): void {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.font = `${o.weight ?? 900} 100px ${o.font ?? "sans-serif"}`;
    const wide = (c.measureText(text).width * size) / 100;
    const k = (size / 100) * Math.min(1, (o.width ?? 1e9) / Math.max(wide, 1e-6));
    c.scale(k, k);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = o.color ?? INK;
    c.fillText(text, 0, 0);
    c.restore();
  }
}
