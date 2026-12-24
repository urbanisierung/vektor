/**
 * The places of all props as text, one line each, so that the page needs neither the rules nor the rooms:
 * `scripts/place.mjs` writes `places.gen.ts`, `place.ts` reads it. A line is one of
 *   @kitchen                                the area of the lines below
 *   mug-id|look|x y z|quaternion            a prop
 *   *name|model|text|screen|x y z|quaternion|scale   furniture
 *   #x y z|half x y z|yaw                   something solid
 * with lengths in tenths of a millimetre and turns in ten-thousandths.
 */
import type { V3 } from "@vektor/shell";
import type { AreaId } from "../building/plan";
import type { Look } from "./bodies";
import type { Finish } from "./finish";
import type { Frame } from "./geometry";
import type { Furnishing } from "./rules";

const FINE = 1e4;
type Quaternion = readonly [number, number, number, number];

export interface Row {
  /** The prop's id, or "<area>/<name>". */
  id: string;
  area: AreaId;
  /** Column major. */
  matrix: readonly number[];
  look?: Look;
  furnishing?: Pick<Furnishing, "model" | "text" | "screen"> & { scale?: number };
}
export interface Stand {
  area: AreaId;
  min: V3;
  max: V3;
  yaw: number;
}

function turnOf(m: readonly number[]): Quaternion {
  const [xx, xy, xz, , yx, yy, yz, , zx, zy, zz] = m as number[] as [number, ...number[]] &
    number[];
  const w = Math.sqrt(Math.max(0, 1 + xx + yy! + zz!)) / 2;
  const x = Math.sqrt(Math.max(0, 1 + xx - yy! - zz!)) / 2;
  const y = Math.sqrt(Math.max(0, 1 - xx + yy! - zz!)) / 2;
  const z = Math.sqrt(Math.max(0, 1 - xx - yy! + zz!)) / 2;
  // The largest is sure, the signs of the others follow from it.
  const most = Math.max(w, x, y, z);
  if (most === w) return [(yz! - zy!) / (4 * w), (zx! - xz!) / (4 * w), (xy! - yx!) / (4 * w), w];
  if (most === x) return [x, (xy! + yx!) / (4 * x), (zx! + xz!) / (4 * x), (yz! - zy!) / (4 * x)];
  if (most === y) return [(xy! + yx!) / (4 * y), y, (yz! + zy!) / (4 * y), (zx! - xz!) / (4 * y)];
  return [(zx! + xz!) / (4 * z), (yz! + zy!) / (4 * z), z, (xy! - yx!) / (4 * z)];
}

function matrixOf([x, y, z, w]: readonly number[], [px, py, pz]: readonly number[]): number[] {
  const k = 2 / (x! * x! + y! * y! + z! * z! + w! * w!);
  const [xx, yy, zz] = [k * x! * x!, k * y! * y!, k * z! * z!];
  const [xy, xz, yz] = [k * x! * y!, k * x! * z!, k * y! * z!];
  const [wx, wy, wz] = [k * w! * x!, k * w! * y!, k * w! * z!];
  const right = [1 - yy - zz, xy + wz, xz - wy, 0];
  const up = [xy - wz, 1 - xx - zz, yz + wx, 0];
  const out = [xz + wy, yz - wx, 1 - xx - yy, 0];
  return [...right, ...up, ...out, px!, py!, pz!, 1];
}

export const frameOf = (m: readonly number[]): Frame => ({
  u: [m[0]!, m[1]!, m[2]!],
  v: [m[4]!, m[5]!, m[6]!],
  n: [m[8]!, m[9]!, m[10]!],
  p: [m[12]!, m[13]!, m[14]!],
});

const pack = (list: readonly number[]): string =>
  list.map((v) => Math.round(v * FINE) || 0).join(" ");
const unpack = (text: string): number[] => text.split(" ").map((v) => Number(v) / FINE);

export function write(rows: readonly Row[], stands: readonly Stand[]): string {
  const areas = [...new Set([...rows, ...stands].map((r) => r.area))];
  return areas
    .flatMap((area) => [
      `@${area}`,
      ...rows
        .filter((r) => r.area === area)
        .map(({ id, matrix, look = {}, furnishing }) => {
          const where = `${pack(matrix.slice(12, 15))}|${pack(turnOf(matrix))}`;
          if (furnishing) {
            const { model, text = "", screen = "", scale } = furnishing;
            const name = id.slice(area.length + 1);
            return `*${name}|${model}|${text}|${screen}|${where}${scale ? `|${scale}` : ""}`;
          }
          const { as = "", frame = "", scale = "" } = look;
          return `${id}|${`${as},${frame},${scale}`.replace(/,+$/, "")}|${where}`;
        }),
      ...stands
        .filter((s) => s.area === area)
        .map(({ min, max, yaw }) => {
          const middle = min.map((v, k) => (v + max[k]!) / 2);
          return `#${pack(middle)}|${pack(min.map((v, k) => (max[k]! - v) / 2))}|${pack([yaw])}`;
        }),
    ])
    .join("\n");
}

export function read(text: string): { rows: Row[]; stands: Stand[] } {
  const rows: Row[] = [];
  const stands: Stand[] = [];
  let area: AreaId = "lobby";
  for (const line of text.split("\n")) {
    const cells = line.slice(1).split("|") as [string, string, string, string, string, string];
    if (line.startsWith("@")) area = cells[0] as AreaId;
    else if (line.startsWith("#")) {
      const [c, h, [yaw]] = [unpack(cells[0]), unpack(cells[1]), unpack(cells[2])];
      stands.push({
        area,
        min: c.map((v, k) => v - h[k]!) as unknown as V3,
        max: c.map((v, k) => v + h[k]!) as unknown as V3,
        yaw: yaw!,
      });
    } else if (line.startsWith("*")) {
      const [name, model, label, screen, at, turn, scale] = cells as unknown as string[];
      rows.push({
        id: `${area}/${name}`,
        area,
        matrix: matrixOf(unpack(turn!), unpack(at!)),
        furnishing: {
          model: model!,
          ...(label && { text: label }),
          ...(screen && { screen }),
          ...(scale && { scale: Number(scale) }),
        },
      });
    } else if (line) {
      const [id, how, at, turn] = line.split("|") as [string, string, string, string];
      const [as, frame, scale] = how.split(",");
      rows.push({
        id,
        area,
        matrix: matrixOf(unpack(turn), unpack(at)),
        look: {
          ...(as && { as: as as NonNullable<Look["as"]> }),
          ...(frame && { frame: frame as Finish }),
          ...(scale && { scale: Number(scale) }),
        },
      });
    }
  }
  return { rows, stands };
}

/** The lines of every area. */
const parts = (text: string): Map<string, string> =>
  new Map(
    text
      .split(/^(?=@)/m)
      .filter(Boolean)
      .map((part) => [part.slice(1, part.indexOf("\n")), part.trimEnd()]),
  );

/** The lines of some areas in place of what they had before. */
export function patched(before: string, areas: readonly AreaId[], now: string): string {
  const [old, fresh] = [parts(before), parts(now)];
  for (const area of areas) {
    const part = fresh.get(area);
    if (part) old.set(area, part);
    else old.delete(area);
  }
  return [...old.values()].join("\n");
}
