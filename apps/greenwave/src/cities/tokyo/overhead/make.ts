/**
 * Writes `overhead.json`: the expressways that the houses' `dress` takes out of the map (`isOverhead`), and piers for them that
 * stand beside the course; and the low bridges where roads meet on the course (`isFlat`), as flat ground. After a new map or course: `node src/cities/tokyo/overhead/make.ts` in apps/greenwave.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  isFlat,
  isOverhead,
} from "../../../../../../packages/newyork/src/fronts/tokyo-overhead.ts";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse } from "../../../course/course.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/tokyo/tiles/", root);
const { points: course } = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/tokyo.json", root), "utf8")) as Packed,
);

type P3 = [x: number, y: number, z: number];
interface Line {
  wide: number;
  points: P3[];
}
const lines: Line[] = [];
const low: Line[] = [];
/** Two lanes and a kerb: the map has the width of the whole road at each half. */
const WIDE = 7.8;
for (const file of (await readdir(tiles)).toSorted()) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  const { roads } = readTile(new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))));
  let first = 0;
  roads.sizes.forEach((size, r) => {
    const points = Array.from({ length: size }, (_, k): P3 => {
      const i = first + k;
      const x = x0 + roads.points[i * 2]! / UNIT;
      return [x, roads.height[i]! / 10, z0 + roads.points[i * 2 + 1]! / UNIT];
    });
    first += size;
    if (roads.bridge[r] === 0 && points.some(([x, y, z]) => isFlat(roads.kind[r]!, y, x, z)))
      low.push({ wide: roads.width[r]! / 4, points: points.filter((p) => p[1] !== 0) });
    // Those with a mark belong to the Rainbow Bridge.
    if (roads.bridge[r] === 0 && points.some(([x, y, z]) => isOverhead(roads.kind[r]!, y, x, z)))
      lines.push({ wide: WIDE, points: points.filter((p) => p[1] !== 0) });
  });
}
// The map cuts them at every tile and junction: together again.
const same = (a: P3, b: P3): boolean =>
  Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.4 && Math.abs(a[1] - b[1]) < 1.5;
for (let i = 0; i < lines.length; i++)
  for (let again = true; again;) {
    again = false;
    const a = lines[i]!;
    for (let j = lines.length - 1; j > i; j--) {
      const b = lines[j]!;
      if (Math.abs(a.wide - b.wide) > 2.5) continue;
      if (same(a.points.at(-1)!, b.points[0]!)) a.points.push(...b.points.slice(1));
      else if (same(b.points.at(-1)!, a.points[0]!)) a.points.unshift(...b.points.slice(0, -1));
      else continue;
      a.wide = Math.max(a.wide, b.wide);
      lines.splice(j, 1);
      again = true;
    }
  }
// Below Aoyama the expressway dives into a cutting right beside the course; here it stays above.
for (const ends of [
  [
    [-1938.9, 0, 137.9],
    [-1750, 0, 122],
    [-1550.5, 0, 98.9],
  ],
  [
    [-1936.9, 0, 122.5],
    [-1750, 0, 112],
    [-1551.2, 0, 91.4],
  ],
] as P3[][])
  lines.push({ wide: WIDE, points: ends });
const kept = lines.filter((l) => l.points.length > 1);

/** A point every `STEP` metres, heights without the map's corners. */
const STEP = 9;
const even = kept.map(({ wide, points }): Line => {
  const at = [0];
  for (let i = 1; i < points.length; i++)
    at.push(
      at[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![2] - points[i - 1]![2]),
    );
  const long = at.at(-1)!;
  const n = Math.max(1, Math.round(long / STEP));
  let i = 0;
  const out = Array.from({ length: n + 1 }, (_, k): P3 => {
    const s = (long * k) / n;
    while (i < points.length - 2 && s > at[i + 1]!) i++;
    const t = (s - at[i]!) / (at[i + 1]! - at[i]! || 1);
    return [0, 1, 2].map((c) => points[i]![c]! + (points[i + 1]![c]! - points[i]![c]!) * t) as P3;
  });
  for (const c of [0, 1, 2] as const)
    for (let pass = 0; pass < (c === 1 ? 12 : 2); pass++) {
      const was = out.map((p) => p[c]);
      for (let k = 1; k < n; k++) out[k]![c] = (was[k - 1]! + 2 * was[k]! + was[k + 1]!) / 4;
    }
  return { wide, points: out };
});

/** Over the course the map guesses 6 m; there they stand at the height of a third floor. Up and down to that 1 in 20. */
const OVER = 9.8;
const SLOPE = 0.05;
for (const { points } of even) {
  for (const p of points) {
    let [best, y] = [60, -Infinity];
    for (const c of course) {
      const d = Math.hypot(c.x - p[0], c.z - p[2]);
      if (d < best) [best, y] = [d, c.y];
    }
    // On the ramps of the bridge they run a storey over the course.
    if (y < 37) p[1] = Math.max(p[1], y + OVER);
  }
  const raise = (i: number, from: number): void => {
    const [a, b] = [points[i]!, points[from]!];
    a[1] = Math.max(a[1], b[1] - Math.hypot(a[0] - b[0], a[2] - b[2]) * SLOPE);
  };
  for (let i = 1; i < points.length; i++) raise(i, i - 1);
  for (let i = points.length - 2; i >= 0; i--) raise(i, i + 1);
  for (let pass = 0; pass < 8; pass++) {
    const was = points.map((p) => p[1]);
    for (let k = 1; k < points.length - 1; k++)
      points[k]![1] = (was[k - 1]! + 2 * was[k]! + was[k + 1]!) / 4;
  }
}

/** Metres free beside the course at a place; under 0: in it. */
const free = (x: number, z: number): number => {
  let [best, room] = [Infinity, 0];
  for (const p of course) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) [best, room] = [d, d - p.half];
  }
  return room;
};
interface Pier {
  at: P3;
  /** To the side, unit. */
  side: [number, number];
  /** The beam, from and to in metres along `side`, and its legs. */
  beam: [number, number];
  legs: number[];
}
const EVERY = 4;
const LEG = 1.9;
const piers: Pier[] = [];
/** One leg below the beam where the course leaves room, else two beside the course and a longer beam. */
function legsAt(
  x: number,
  z: number,
  side: readonly [number, number],
  [from, to]: [number, number],
): Pick<Pier, "beam" | "legs"> | null {
  const room = (off: number): number => free(x + side[0] * off, z + side[1] * off);
  const middle = (from + to) / 2;
  for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4].map((d) => middle + d))
    if (room(off) > LEG && off > from + 1 && off < to - 1) return { beam: [from, to], legs: [off] };
  const seek = (way: number): number | null => {
    for (let d = 0; d < 26; d += 0.5) if (room(middle + way * d) > LEG) return middle + way * d;
    return null;
  };
  const [left, right] = [seek(-1), seek(1)];
  if (left === null || right === null) return null;
  return { beam: [Math.min(from, left - 1), Math.max(to, right + 1)], legs: [left, right] };
}
const served = even.map((l) => new Uint8Array(l.points.length));
const missing: string[] = [];
even.forEach((line, l) => {
  for (let k = 2; k < line.points.length - 1; k++) {
    if (served[l]![k]) continue;
    const [x, y, z] = line.points[k]!;
    const [a, b] = [line.points[k - 1]!, line.points[k + 1]!];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const side: [number, number] = [-(b[2] - a[2]) / long, (b[0] - a[0]) / long];
    let beam: [number, number] = [-line.wide / 2, line.wide / 2];
    // Those that run beside it stand on the same beam.
    even.forEach((other, o) => {
      other.points.forEach((p, i) => {
        const [dx, dz] = [p[0] - x, p[2] - z];
        const off = dx * side[0] + dz * side[1];
        const ahead = Math.abs(dx * side[1] - dz * side[0]);
        if (Math.abs(off) > 17 || Math.abs(p[1] - y) > 1.6) return;
        if (ahead < STEP * (EVERY - 0.5)) served[o]![i] = 1;
        if (ahead <= STEP / 2 + 0.1)
          beam = [Math.min(beam[0], off - other.wide / 2), Math.max(beam[1], off + other.wide / 2)];
      });
    });
    const found = legsAt(x, z, side, beam);
    if (!found) {
      missing.push(`${x.toFixed(0)}, ${z.toFixed(0)}`);
      continue;
    }
    piers.push({ at: [x, y, z], side, ...found });
  }
});

/** Rows across the low bridges: left edge, middle, right edge. Never over the course's own deck, which rises out of them at 1 in 8. */
const ROW = 5;
const rows = low
  .filter((l) => l.points.length > 1)
  .map(({ wide, points }) => {
    const out: { edges: [P3, P3, P3]; ahead: [number, number] }[] = [];
    points.slice(1).forEach((b, i) => {
      const a = points[i]!;
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const n = Math.max(1, Math.round(long / ROW));
      const c = points[i + 2];
      const next = c ? Math.hypot(c[0] - b[0], c[2] - b[2]) || 1 : 1;
      for (let k = i === 0 ? 0 : 1; k <= n; k++) {
        const t = k / n;
        let [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
        if (k === n && c) {
          [dx, dz] = [dx + (c[0] - b[0]) / next, dz + (c[2] - b[2]) / next];
          const size = Math.hypot(dx, dz) || 1;
          [dx, dz] = [dx / size, dz / size];
        }
        const edges = [-1, 0, 1].map((side): P3 => {
          const x = a[0] + (b[0] - a[0]) * t - dz * side * (wide / 2);
          const z = a[2] + (b[2] - a[2]) * t + dx * side * (wide / 2);
          let y = a[1] + (b[1] - a[1]) * t;
          for (const p of course) {
            const room = Math.hypot(p.x - x, p.z - z) - p.half;
            if (Math.abs(p.y - y) < 4) y = Math.min(y, p.y - 0.08 + Math.max(0, room - 3) / 8);
          }
          return [x, y, z];
        }) as [P3, P3, P3];
        out.push({ edges, ahead: [dx, dz] });
      }
    });
    return { wide, points, out };
  });
/** Whether a place lies on another low bridge than `but`. */
const onOther = ([x, , z]: P3, but: unknown): boolean =>
  rows.some(
    (row) =>
      row !== but &&
      row.points.slice(1).some((b, i) => {
        const a = row.points[i]!;
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const t = Math.max(
          0,
          Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)),
        );
        return Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) < row.wide / 2 + 0.2;
      }),
  );
const rails: P3[][] = [];
for (const row of rows)
  for (const side of [0, 2] as const) {
    // With what is outside on its right.
    const edge = row.out.map((r) => r.edges[side]);
    if (side === 0) edge.reverse();
    let run: P3[] = [];
    for (const p of [...edge, null]) {
      if (p && free(p[0], p[2]) > 1.2 && !onOther(p, row)) {
        run.push(p);
        continue;
      }
      if (run.length > 1) rails.push(run);
      run = [];
    }
  }

// The high ones stand on piers, too; their underside is higher than an expressway's.
for (const { wide, points, out } of rows) {
  if (Math.min(...points.map((p) => p[1])) < 15) continue;
  for (let k = 3; k < out.length - 1; k += 7) {
    const {
      edges: [, [x, y, z]],
      ahead: [dx, dz],
    } = out[k]!;
    const found = legsAt(x, z, [-dz, dx], [-wide / 2, wide / 2]);
    if (found) piers.push({ at: [x, y + 0.5, z], side: [-dz, dx], ...found });
  }
}

const round = (v: number, by = 10): number => Math.round(v * by) / by;
const file = {
  lines: even.map((l) => ({ wide: l.wide, points: l.points.map((p) => p.map((v) => round(v))) })),
  flats: rows.map((r) => r.out.flatMap((o) => o.edges.flat().map((v) => round(v, 50)))),
  rails: rails.map((r) => r.flat().map((v) => round(v, 50))),
  piers: piers.map((p) => ({
    at: p.at.map((v) => round(v)),
    side: p.side.map((v) => round(v, 1000)),
    beam: p.beam.map((v) => round(v)),
    legs: p.legs.map((v) => round(v)),
  })),
};
await writeFile(new URL("overhead.json", import.meta.url), JSON.stringify(file));
console.log(
  `${file.lines.length} lines, ${even.reduce((n, l) => n + l.points.length, 0)} points, ${piers.length} piers, ${piers.filter((p) => p.legs.length > 1).length} of them over the course; ${rows.length} low bridges, ${rails.length} rails; no room at ${missing.join("; ")}`,
);
