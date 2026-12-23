/** What the props of the packs share: printed cards, cloth, rope and glass. */
import type { V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import { headline, paper } from "../paper/stock";
import { flipped, patch, type Build } from "../shapes";
import { drawing, fill, label, soft, turned, type LabelOptions, type Paint } from "./kit";

export const flat = -Math.PI / 2;

export interface CardOptions extends LabelOptions {
  /** Paper colour. */
  color?: string;
  ink?: string;
  family?: "sans-serif" | "serif" | "monospace";
  italic?: boolean;
  /** Largest type, millimetres. */
  most?: number;
  frame?: string;
}

/** Printed lines ("\n" between them) as large as fit. */
export const printed =
  (
    text: string,
    { color = "#f4f1e6", ink = "#1c1c20", family, italic, most, frame }: CardOptions = {},
  ): Paint =>
  (c, random, w, h) => {
    paper(c, w, h, color, random);
    const edge = Math.min(w, h) * 0.07;
    if (frame) {
      c.strokeStyle = frame;
      c.lineWidth = edge * 0.35;
      c.strokeRect(edge * 0.5, edge * 0.5, w - edge, h - edge);
    }
    headline(
      c,
      text,
      { x: edge * 1.3, y: edge, width: w - edge * 2.6, height: h - edge * 2 },
      most ?? h * 0.4,
      { colour: ink, bold: true, ...(family && { family }), ...(italic && { italic }) },
    );
  };

/** A card, tag or plate of the given size with its text, facing +Z before the pose. */
export function card(
  b: Build,
  width: number,
  height: number,
  text: string,
  options: CardOptions = {},
): void {
  label(b, width, height, printed(text, options), options);
}

export interface Cloth {
  /** The point at s to the right and t down, both 0..1. */
  at(s: number, t: number): V3;
  color: string;
  paint?: Paint;
  /** Size of the flat piece, metres, for the print. */
  width: number;
  height: number;
  columns?: number;
  rows?: number;
  finish?: Finish;
}

/** A thin sheet of cloth bent in space, printed in front and plain behind, with a woven grain. */
export function drape(b: Build, o: Cloth): void {
  const { at, color, paint, width, height, columns = 24, rows = 30, finish = "whitePlastic" } = o;
  const weave: Paint = (c, random, w, h) => {
    fill(c, color, 0, 0, w, h);
    for (let i = 0; i < 2600; i++)
      fill(
        c,
        i % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.08)",
        random() * w,
        random() * h,
        i % 4 < 2 ? 4 : 0.8,
        i % 4 < 2 ? 0.8 : 4,
      );
  };
  const mesh = patch(columns, rows, at);
  const side = (print: Paint) => drawing(width, height, print, 1.6);
  b.sheets.push(
    {
      mesh,
      finish,
      drawing: side((c, random, w, h) => {
        weave(c, random, w, h);
        paint?.(c, random, w, h);
      }),
    },
    { mesh: flipped(mesh), finish, drawing: side(weave) },
  );
}

/** A bell of glass over `at`, on a ring of wood or brass. */
export function dome(b: Build, at: V3, radius: number, height: number): void {
  const straight = height - radius;
  const profile: [number, number][] = [
    [0, radius],
    [straight, radius],
  ];
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    profile.push([straight + Math.sin(a) * radius, Math.cos(a) * radius + 0.0001]);
  }
  turned(b.of("glass"), at, profile, 32);
  turned(
    b.of("brass"),
    at,
    [
      [-0.004, radius + 0.004],
      [0.006, radius + 0.004],
      [0.006, radius - 0.002],
    ],
    32,
  );
  turned(
    b.of("glass"),
    [at[0], at[1] + height, at[2]],
    [
      [-0.002, 0.006],
      [0.008, 0.011],
      [0.018, 0.007],
      [0.02, 0],
    ],
    16,
  );
}

/** A flat cushion with a button in each corner and a cord around it. */
export function cushion(b: Build, at: V3, width: number, depth: number, height = 0.05): void {
  const [x, y, z] = at;
  soft(b.of("redFabric"), at, width, height, depth, height * 0.9, height * 0.42);
  const [hx, hz, m] = [width / 2 - 0.004, depth / 2 - 0.004, y + height / 2];
  b.of("brass").pipe(
    [
      [x - hx, m, z - hz],
      [x + hx, m, z - hz],
      [x + hx, m, z + hz],
      [x - hx, m, z + hz],
      [x - hx, m, z - hz],
    ],
    0.004,
    6,
  );
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      turned(
        b.of("brass"),
        [x + sx * hx, y, z + sz * hz],
        [
          [0, 0],
          [0.004, 0.008],
          [height * 0.75, 0.003],
          [height * 0.8, 0],
        ],
        10,
      );
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Piecewise linear through [t, value] pairs. */
export function along(t: number, pairs: readonly (readonly [number, number])[]): number {
  let i = 1;
  while (i < pairs.length - 1 && t > pairs[i]![0]) i++;
  const [[a, va], [z, vz]] = [pairs[i - 1]!, pairs[i]!];
  return lerp(va, vz, smooth(Math.max(0, Math.min(1, (t - a) / (z - a)))));
}
