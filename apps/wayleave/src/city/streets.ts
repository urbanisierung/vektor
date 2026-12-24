/** Roads of the sim as those of a `Tile`: whole curves, so that every tile that shows a part of one paints it the same. */
import { Extra, type Tile, UNIT } from "@vektor/newyork";
import { CHUNK, Form, LaidRoad, ROAD_WIDTHS, RoadKind } from "@vektor/wayleave-wasm";
import { atNodes } from "./crossings";

/** `RoadKind`s as kinds of roads of packages/newyork. */
const KINDS = [6, 4, 1, 6, 6, 3, 6, 9, 10, 6, 2] as const;

interface Line {
  points: number[];
  /** Decimetres over the water, 0 on the ground. */
  heights: number[];
  kind: number;
  width: number;
  way: number;
  id: number;
  /** See `Extra`. */
  extra: number;
}

const step = (v: number) => Math.round(v * UNIT);

/** Nodes where a road on the ground ends: there a bridge begins on the ground too, whatever its own height says. */
export function landings(words: Uint32Array): Set<number> {
  const out = new Set<number>();
  for (let at = 0; at < words.length; at += LaidRoad.words)
    if (((words[at + LaidRoad.look]! >> 8) & 0xff) === Form.ground)
      out.add(words[at + LaidRoad.from]!).add(words[at + LaidRoad.to]!);
  return out;
}

/** `x0`, `z0`: the tile's corner. */
export function streetsOf(
  words: Uint32Array<ArrayBuffer>,
  nodes: Uint32Array<ArrayBuffer>,
  x0: number,
  z0: number,
): Tile["roads"] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const lines: Line[] = [];
  const waits = atNodes(words, nodes);
  const landed = landings(words);
  for (let at = 0; at < words.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const y = f.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
    const look = words[at + LaidRoad.look]!;
    const ring = look >>> 24 !== 0;
    // A roundabout is small: finer, so that it looks round.
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / (ring ? 3 : 12)));
    const [kind, form] = [look & 0xff, (look >> 8) & 0xff];
    if (form === Form.tunnel) continue;
    const bridge = form === Form.bridge;
    const ends = [landed.has(words[at + LaidRoad.from]!), landed.has(words[at + LaidRoad.to]!)];
    const wait = waits.get(words[at + LaidRoad.id]!);
    const point = (i: number): [number, number, number] => {
      const t = i / parts;
      const s = 1 - t;
      const mix = (a: number, b: number, e: number) => s * s * a + 2 * s * t * b + t * t * e;
      return [
        mix(c[0]!, c[2]!, c[4]!) - x0,
        mix(c[1]!, c[3]!, c[5]!) - z0,
        bridge && !(i === 0 && ends[0]) && !(i === parts && ends[1])
          ? Math.max(1, Math.round(mix(y[0]!, y[1]!, y[2]!) * 10))
          : 0,
      ];
    };
    let open: Line | null = null;
    for (let i = 1; i <= parts; i++) {
      const [a, b] = [point(i - 1), point(i)];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // A bridge is solid: every piece of it stands in one tile only.
      if (bridge && (mx < 0 || mz < 0 || mx >= CHUNK || mz >= CHUNK)) {
        open = null;
        continue;
      }
      if (!open) {
        open = {
          points: [step(a[0]), step(a[1])],
          heights: [a[2]],
          kind: KINDS[kind] ?? 6,
          width: (ROAD_WIDTHS[kind] ?? 9) * 4,
          way: Number(kind === RoadKind.oneWay || kind === RoadKind.ramp),
          id: words[at + LaidRoad.id]!,
          extra: (kind + 1) | (ring ? Extra.ring : 0),
        };
        if (i === 1) open.extra |= wait?.[0] ?? 0;
        lines.push(open);
      }
      open.points.push(step(b[0]), step(b[1]));
      open.heights.push(b[2]);
      if (i === parts) open.extra |= wait?.[1] ?? 0;
    }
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
    way: Uint8Array.from(lines, (l) => l.way),
    height: Int16Array.from(lines.flatMap((l) => l.heights)),
    bridge: none,
    seed: Uint16Array.from(lines, (l) => Math.imul(l.id + 1, 0x9e3779b1) >>> 16),
    extra: Uint32Array.from(lines, (l) => l.extra >>> 0),
  };
}
