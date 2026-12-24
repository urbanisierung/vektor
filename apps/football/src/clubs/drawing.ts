/** Crests, logos and the trophy: filled and stroked SVG paths in a 100 x 100 box, so SVG and canvas come from the same shapes. */
export interface Shape {
  /** SVG path data. */
  d: string;
  fill?: string;
  stroke?: string;
  /** Of the stroke, in box units; ends and corners are round. */
  width?: number;
}
export type Drawing = readonly Shape[];

export function toSvg(drawing: Drawing, size = 100): string {
  const paths = drawing.map((s) => {
    const line = s.stroke
      ? ` stroke="${s.stroke}" stroke-width="${s.width ?? 1}" stroke-linecap="round" stroke-linejoin="round"`
      : "";
    return `<path d="${s.d}" fill="${s.fill ?? "none"}"${line}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${paths.join("")}</svg>`;
}

/** Top left corner at x, y. Makes Path2D objects: paint once into a picture, not every frame. */
export function paint(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of drawing) {
    const path = new Path2D(s.d);
    if (s.fill) {
      ctx.fillStyle = s.fill;
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas, not an array
      ctx.fill(path);
    }
    if (s.stroke) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.width ?? 1;
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Points as x, y, x, y, ...; closed. */
export const poly = (points: readonly number[]): string =>
  `M${r2(points[0]!)} ${r2(points[1]!)}L${points.slice(2).map(r2).join(" ")}Z`;
export const circle = (x: number, y: number, r: number): string =>
  `M${r2(x - r)} ${r2(y)}A${r} ${r} 0 1 0 ${r2(x + r)} ${r2(y)}A${r} ${r} 0 1 0 ${r2(x - r)} ${r2(y)}Z`;
export const rect = (x: number, y: number, w: number, h: number): string =>
  poly([x, y, x + w, y, x + w, y + h, x, y + h]);
/** A point at `deg` (0 up, clockwise) and distance `r` from x, y. */
export const at = (x: number, y: number, r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r2(x + r * Math.sin(a)), r2(y - r * Math.cos(a))];
};
/** A star, or a regular polygon when both radii are alike. */
export const star = (x: number, y: number, outer: number, inner: number, tips: number): string =>
  poly(
    Array.from({ length: tips * 2 }, (_, i) =>
      at(x, y, i % 2 ? inner : outer, (i * 180) / tips),
    ).flat(),
  );
