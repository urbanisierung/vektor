/** Setting text: wrapped by what it really measures, as large as the room allows. */
import type { Ctx } from "../../types";
import { INK } from "./ink";

export interface TextStyle {
  font?: string;
  weight?: number | string;
  color?: string;
  /** Largest size of the type, in the units of the canvas. */
  max?: number;
  align?: "left" | "center" | "right";
  /** Where the lines sit if the box is taller than they are. */
  valign?: "top" | "middle" | "bottom";
  leading?: number;
  /** Letter spacing in parts of the size. */
  spacing?: number;
  outline?: string;
  italic?: boolean;
}
type Measure = (text: string) => number;

/** Lines of at most `width`. A word that is wider than that stays whole. */
export function wrap(text: string, width: number, measure: Measure): string[] {
  const out: string[] = [];
  for (const part of text.split("\n")) {
    let line = "";
    for (const word of part.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && measure(longer) > width) {
        out.push(line);
        line = word;
      } else line = longer;
    }
    out.push(line);
  }
  return out;
}

/** The largest size up to `max` at which the wrapped text fits; `measure` is for size 1. */
export function setting(
  text: string,
  width: number,
  height: number,
  measure: Measure,
  max: number,
  leading = 1.15,
): { size: number; lines: string[] } {
  let size = Math.min(max, height);
  for (;;) {
    const lines = wrap(text, width / size, measure);
    const widest = Math.max(...lines.map(measure)) * size;
    const tall = (lines.length - 1) * size * leading + size;
    if ((widest <= width && tall <= height) || size < max / 40)
      return { size: Math.min(size, width / Math.max(widest / size, 1e-6)), lines };
    size *= 0.94;
  }
}

/** Sets `text` into the box and returns the height it took. */
export function block(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  s: TextStyle = {},
): number {
  if (!text || width <= 0 || height <= 0) return 0;
  c.save();
  // Set at 100 and scaled: small type would otherwise be hinted out of shape.
  c.font = `${s.italic ? "italic " : ""}${s.weight ?? 700} 100px ${s.font ?? "sans-serif"}`;
  c.letterSpacing = `${(s.spacing ?? 0) * 100}px`;
  const measure = (t: string) => c.measureText(t).width / 100;
  const leading = s.leading ?? 1.15;
  const { size, lines } = setting(text, width, height, measure, s.max ?? height, leading);
  const tall = (lines.length - 1) * size * leading + size;
  const valign = s.valign ?? "middle";
  const top =
    y + (valign === "top" ? 0 : valign === "bottom" ? height - tall : (height - tall) / 2);
  const align = s.align ?? "center";
  const at = x + (align === "left" ? 0 : align === "right" ? width : width / 2);
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  lines.forEach((line, i) => {
    c.save();
    c.translate(at, top + size * 0.82 + i * size * leading);
    c.scale(size / 100, size / 100);
    if (s.outline) {
      c.strokeStyle = s.outline;
      c.lineWidth = 17;
      c.strokeText(line, 0, 0);
    }
    c.fillStyle = s.color ?? INK;
    c.fillText(line, 0, 0);
    c.restore();
  });
  c.restore();
  return tall;
}
