/** Boats keep off the land, the piers and the models: every place but New York, which `boats.test.ts` looks at. */
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Area, cornerOf, COVER_SIDE, HALF, readLand, readTile, TILE, UNIT } from "@vektor/newyork";
import { expect, it } from "vite-plus/test";
import { PLACES } from "../places";
import { NEW_YORK } from "../places/new-york";
import { boatRecords } from "./boats";
import { lifeOf } from "./lives";
import { Lane } from "./table";

const cities = new URL("../../../../packages/cities/data/", import.meta.url);
const open = (path: string) =>
  new Uint8Array(gunzipSync(readFileSync(new URL(path, cities)))) as Uint8Array<ArrayBuffer>;
/** To each side of a boat's middle. */
const HULL = 4;
/** What a boat draws behind it. Where it turns back, its wake must not come out of a mole. Small ferries land. */
const WAKE = 140;
const DRAWS: readonly number[] = [Lane.ferry, Lane.tug, Lane.ship];

/** Under the arch of the Rialto they may, which is a block to an aircraft: x, z, radius. */
const ARCHES: Readonly<Record<string, readonly [number, number, number]>> = {
  venice: [-318, 1327, 30],
};

/** What is painted last at x, z of a tile; nothing where there is no tile. */
function painted(id: string, column: number, row: number) {
  const path = `${id}/tiles/${column}_${row}.bin`;
  if (!existsSync(new URL(path, cities))) return () => undefined;
  const { areas } = readTile(open(path));
  const [x0, z0] = cornerOf(column, row);
  const all: { kind: number; rings: Int16Array[] }[] = [];
  let [ring, point] = [0, 0];
  for (let i = 0; i < areas.rings.length; i++) {
    const rings = [];
    for (let r = 0; r < areas.rings[i]!; r++) {
      const size = areas.sizes[ring++]!;
      rings.push(areas.points.subarray(point * 2, (point + size) * 2));
      point += size;
    }
    if (areas.kind[i] === Area.water || areas.kind[i] === Area.pier)
      all.push({ kind: areas.kind[i]!, rings });
  }
  return (x: number, z: number): number => {
    const [u, v] = [(x - x0) * UNIT, (z - z0) * UNIT];
    let found: number = Area.town;
    for (const { kind, rings } of all) {
      let inside = false;
      for (const p of rings)
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const [az, bz] = [p[i + 1]!, p[j + 1]!];
          if (az > v !== bz > v && u < ((p[j]! - p[i]!) * (v - az)) / (bz - az) + p[i]!)
            inside = !inside;
        }
      if (inside) found = kind;
    }
    return found;
  };
}

/** Solids of the models that stand in the water. */
function solidsOf(id: string) {
  const bytes = open(`${id}/landmarks.bin`);
  const all = new DataView(bytes.buffer);
  return Array.from({ length: all.getUint32(4, true) }, (_, i) => {
    const n = (k: number) => all.getFloat32(8 + i * 44 + k * 4, true);
    return {
      x: n(0),
      z: n(2),
      a: n(3),
      c: n(5),
      foot: n(1) - n(4),
      upright: Math.abs(n(6)) + Math.abs(n(8)) < 1e-4,
      sin: 2 * n(7) * n(9),
      cos: 1 - 2 * n(7) * n(7),
    };
  }).filter((s) => {
    const [x, z, radius] = ARCHES[id] ?? [0, 0, 0];
    return s.upright && s.foot < 3 && Math.hypot(s.x - x, s.z - z) >= radius;
  });
}

const withBoats = PLACES.filter((p) => p !== NEW_YORK && lifeOf(p.sim)?.waters.routes.length);

it.each(withBoats.map((p) => [p.id, p.sim] as const))("%s", { timeout: 60_000 }, (id, sim) => {
  const { cover } = readLand(open(`${id}/land.bin`));
  const solids = solidsOf(id);
  const tiles = new Map<number, ReturnType<typeof painted>>();
  const what = (x: number, z: number): string => {
    const [column, row] = [Math.floor((x + HALF) / TILE), Math.floor((z + HALF) / TILE)];
    const key = row * 100 + column;
    if (!tiles.has(key)) tiles.set(key, painted(id, column, row));
    const at = Math.round((z + HALF) / 20) * COVER_SIDE + Math.round((x + HALF) / 20);
    const kind = tiles.get(key)!(x, z) ?? cover[at];
    if (kind !== Area.water) return kind === Area.pier ? "a pier" : "land";
    return solids.some(
      (s) =>
        Math.abs((x - s.x) * s.cos - (z - s.z) * s.sin) < s.a &&
        Math.abs((x - s.x) * s.sin + (z - s.z) * s.cos) < s.c,
    )
      ? "a model"
      : "";
  };
  const { data } = boatRecords(lifeOf(sim)!.waters);
  const bits = new Uint32Array(data.buffer);
  const struck = new Set<string>();
  let before = [0, 0] as readonly [number, number];
  for (let i = 0; i < data.length; i += 8) {
    // The first boat of a stretch stands for all that follow it.
    if (bits[i + 7]! & 0xffff) continue;
    const [ax, az, bx, bz] = [data[i]!, data[i + 2]!, data[i + 4]!, data[i + 6]!];
    const long = Math.hypot(bx - ax, bz - az);
    // Between there and back lies a short piece across.
    const [px, pz] = before;
    before = [(bx - ax) / long, (bz - az) / long];
    const turned = px * before[0] + pz * before[1] < 0.2 && long > WAKE;
    const behind = turned && DRAWS.includes((bits[i + 7]! >>> 16) & 0xff) ? WAKE : 0;
    for (let s = -behind; s < long; s += 6)
      for (const side of [-HULL, HULL]) {
        const x = ax + ((bx - ax) * s - (bz - az) * side) / long;
        const z = az + ((bz - az) * s + (bx - ax) * side) / long;
        if (Math.max(Math.abs(x), Math.abs(z)) >= HALF) continue;
        const why = what(x, z) && (s < 0 ? "a wake over " : "") + what(x, z);
        if (why)
          struck.add(`${why} near ${Math.round(x / 100) * 100}, ${Math.round(z / 100) * 100}`);
      }
  }
  expect([...struck]).toEqual([]);
});
