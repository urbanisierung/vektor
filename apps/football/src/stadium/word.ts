/** Words that are built: letters of seats, names on a roof's edge. */
import { glyphs, textWidth } from "@vektor/shell";

/** What the stroke font can write. */
export const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .replaceAll("ø", "o")
    .replaceAll("Ø", "O")
    .replaceAll("'", "")
    .toUpperCase();

type P2 = readonly [number, number];
/** Convex polygons, x to the right from the middle, y up from the foot. The breve of Ğ is drawn. */
export function letters(text: string, size: number): P2[][] {
  const word = plain(text);
  const half = textWidth(word, size) / 2;
  const out: P2[][] = glyphs(word, size).map((poly) => poly.map(([x, y]): P2 => [x - half, y]));
  const at = text.normalize("NFC").toUpperCase().indexOf("Ğ");
  if (at >= 0) {
    const from = textWidth(word.slice(0, at), size) + (at > 0 ? 0.15 * size : 0);
    const x = from + textWidth("G", size) / 2 - half;
    const bow = (p: number, q: number, r: number, s: number): P2[] =>
      [
        [p, q],
        [r, s],
        [r, s + 0.13],
        [p, q + 0.13],
      ].map(([a, b]): P2 => [x + a! * size, b! * size]);
    out.push(bow(-0.24, 1.24, -0.08, 1.1), bow(-0.08, 1.1, 0.08, 1.1), bow(0.08, 1.1, 0.24, 1.24));
  }
  return out;
}
export const inside = (poly: readonly P2[], x: number, y: number): boolean => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i]!, poly[(i + 1) % poly.length]!];
    const side = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (side === 0) continue;
    if (sign !== 0 && side > 0 !== sign > 0) return false;
    sign = side;
  }
  return true;
};
