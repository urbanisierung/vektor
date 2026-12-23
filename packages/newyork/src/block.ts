import type { CityBlockDesc } from "@vektor/engine";
import earcut from "earcut";
import { MODELLED } from "./modelled";
import { cornerOf, type Tile, UNIT } from "./tile";

const MOST = 65536;

/**
 * The buildings of a tile for the engine, only those with a top at least `least` metres over their ground.
 * Null when there is none. Buildings with a model of their own keep their number and get no walls.
 */
export function buildBlock(
  tile: Tile,
  column: number,
  row: number,
  least = 0,
): CityBlockDesc | null {
  const { rings, sizes, points, top, base, ground, kind, roof, mark } = tile.buildings;
  let count = 0;
  while (count < rings.length && count < MOST && top[count]! >= least * 10) count++;
  if (count === 0) return null;
  const buildings = new Uint32Array(count * 2);
  const walls: number[] = [];
  const corners: number[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let ring = 0;
  let at = 0; // points
  for (let b = 0; b < count; b++) {
    if (MODELLED.has(mark[b]!)) {
      for (let r = 0; r < rings[b]!; r++) at += sizes[ring++]!;
      continue;
    }
    // Down into the ground, which slopes; parts that hang in the air stay there.
    const low = ground[b]! + (base[b]! > 0 ? base[b]! : -40);
    const high = Math.min(ground[b]! + top[b]!, 32767);
    buildings[b * 2] = (low & 0xffff) | (high << 16);
    buildings[b * 2 + 1] =
      kind[b]! | (roof[b]! << 8) | (((b * 40503 + column * 7919 + row) & 0xffff) << 16);
    min[1] = Math.min(min[1], low / 10);
    max[1] = Math.max(max[1], high / 10);
    const first = at;
    const holes: number[] = [];
    for (let r = 0; r < rings[b]!; r++) {
      const size = sizes[ring++]!;
      if (r > 0) holes.push(at - first);
      let along = 0;
      for (let k = 0; k < size; k++) {
        const i = (at + k) * 2;
        const j = (at + ((k + 1) % size)) * 2;
        const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
        const owner = b | (Math.min(Math.round((along * 4) / UNIT), 65535) << 16);
        walls.push((ax & 0xffff) | (az << 16), (bx & 0xffff) | (bz << 16), owner);
        along += Math.hypot(bx - ax, bz - az);
        min[0] = Math.min(min[0], ax);
        max[0] = Math.max(max[0], ax);
        min[2] = Math.min(min[2], az);
        max[2] = Math.max(max[2], az);
      }
      at += size;
    }
    const flat = points.subarray(first * 2, at * 2);
    const made = earcut(flat, holes);
    for (let t = 0; t < made.length; t += 3) {
      let [i, j, k] = [made[t]! * 2, made[t + 1]! * 2, made[t + 2]! * 2];
      const turn =
        (flat[j]! - flat[i]!) * (flat[k + 1]! - flat[i + 1]!) -
        (flat[j + 1]! - flat[i + 1]!) * (flat[k]! - flat[i]!);
      if (turn > 0) [j, k] = [k, j]; // up is where x and z turn left
      for (const v of [i, j, k]) corners.push((flat[v]! & 0xffff) | (flat[v + 1]! << 16), b);
    }
  }
  const origin = cornerOf(column, row);
  return {
    origin,
    min: [origin[0] + min[0] / UNIT, min[1], origin[1] + min[2] / UNIT],
    max: [origin[0] + max[0] / UNIT, max[1], origin[1] + max[2] / UNIT],
    buildings,
    walls: new Uint32Array(walls),
    corners: new Uint32Array(corners),
  };
}
