/** Handwriting: letters as strokes, in several hands. */
import type { Ctx, Random } from "../types";

export const HANDS = ["marker", "ballpoint", "hurried", "neat", "grandma", "capitals"] as const;
export type Hand = (typeof HANDS)[number];
export interface WriteOptions {
  hand: Hand;
  random: Random;
  /** Left edge (or middle, right edge) and top, millimetres. */
  x: number;
  y: number;
  /** Height of a capital letter. */
  size: number;
  /** Wraps at spaces beyond this. */
  width?: number;
  align?: "left" | "center" | "right";
  color?: string;
}
/** Draws `text` and returns the space it took. A stand-in. */
export function write(c: Ctx, text: string, o: WriteOptions): { width: number; height: number } {
  const lines = text.split("\n");
  c.font = `${o.size * 1.35}px cursive`;
  c.fillStyle = o.color ?? "#223";
  c.textAlign = o.align ?? "left";
  lines.forEach((line, i) => c.fillText(line, o.x, o.y + o.size * (1 + i * 1.6)));
  return { width: o.width ?? 0, height: lines.length * o.size * 1.6 };
}
/** The largest `size` up to `most` at which `text` fits. */
export function fit(
  text: string,
  _hand: Hand,
  width: number,
  height: number,
  most: number,
): number {
  const lines = text.split("\n");
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return Math.min(most, height / lines.length / 1.6, width / longest / 0.75);
}
