/** Roads of the sim as those of a `Tile`: whole curves, so that every tile that shows a part of one paints it the same. */
import { type Tile, UNIT } from "@vektor/newyork";
import { Road, ROAD_WIDTHS } from "@vektor/wayleave-wasm";

/** Street, avenue, highway: as kinds of roads of packages/newyork. */
const KINDS = [6, 4, 1] as const;

const step = (v: number) => Math.round(v * UNIT);

/** `x0`, `z0`: the tile's corner. */
export function streetsOf(words: Uint32Array<ArrayBuffer>, x0: number, z0: number): Tile["roads"] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const lines: { points: number[]; kind: number; width: number; id: number }[] = [];
  for (let at = 0; at < words.length; at += Road.words) {
    const c = f.subarray(at + Road.curveF, at + Road.curveF + 6);
    const parts = Math.max(1, Math.ceil(f[at + Road.lengthF]! / 12));
    const kind = words[at + Road.kind]! & 0xff;
    const points: number[] = [];
    for (let i = 0; i <= parts; i++) {
      const t = i / parts;
      const s = 1 - t;
      points.push(
        step(s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]! - x0),
        step(s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]! - z0),
      );
    }
    lines.push({
      points,
      kind: KINDS[kind] ?? 6,
      width: (ROAD_WIDTHS[kind] ?? 9) * 4,
      id: words[at + Road.id]!,
    });
  }
  // Small ones first.
  lines.sort((a, b) => b.kind - a.kind);
  const none = new Uint8Array(lines.length);
  return {
    sizes: Uint16Array.from(lines, (l) => l.points.length / 2),
    points: Int16Array.from(lines.flatMap((l) => l.points)),
    kind: Uint8Array.from(lines, (l) => l.kind),
    level: none,
    width: Uint8Array.from(lines, (l) => l.width),
    way: none,
    height: new Int16Array(lines.reduce((sum, l) => sum + l.points.length / 2, 0)),
    bridge: none,
    seed: Uint16Array.from(lines, (l) => Math.imul(l.id + 1, 0x9e3779b1) >>> 16),
  };
}
