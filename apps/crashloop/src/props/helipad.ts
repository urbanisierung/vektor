/**
 * Chad's landing pad is paint on the roof, but a picture always lies on an opaque sheet. So the sheet
 * is only as large as the paint: the two rings, the H and the words, in the drawing's 2000 mm square.
 */
import type { MeshData } from "@vektor/engine";

type XY = readonly [number, number];
const SIDE = 2000;
const SEGMENTS = 64;
/** Inner and outer radius of the yellow and the white ring. */
const RINGS = [
  [840, 960],
  [768, 792],
] as const;
/** Left, top, width, height: the two posts of the H, its bar, and the line of words. */
const BLOCKS = [
  [640, 460, 140, 760],
  [1220, 460, 140, 760],
  [780, 770, 440, 140],
  [520, 1330, 960, 280],
] as const;

/** Flat in the XY plane around the middle, facing +Z, `width` metres for the whole square. */
export function helipad(width: number): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const k = width / SIDE;
  /** Corners counterclockwise as seen from the front, in millimetres from the top left. */
  const quad = (...corners: readonly [XY, XY, XY, XY]) => {
    const first = vertices.length / 8;
    for (const [x, y] of corners)
      vertices.push((x - SIDE / 2) * k, (SIDE / 2 - y) * k, 0, 0, 0, 1, x / SIDE, y / SIDE);
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const at = (r: number, i: number): XY => {
    const a = (i / SEGMENTS) * Math.PI * 2;
    return [SIDE / 2 + Math.cos(a) * r, SIDE / 2 - Math.sin(a) * r];
  };
  for (const [inner, outer] of RINGS)
    for (let i = 0; i < SEGMENTS; i++)
      quad(at(inner, i), at(outer, i), at(outer, i + 1), at(inner, i + 1));
  for (const [x, y, w, h] of BLOCKS) quad([x, y], [x, y + h], [x + w, y + h], [x + w, y]);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
