import { CityWall } from "@vektor/engine";
import type { Thing } from "../things";
import { cornerOf, UNIT } from "../tile";
import { RAISED } from "./hong-kong-raised";
import type { Dress } from "./index";
import { chance, facing, roofed } from "./tokyo";

/** Kinds of city_town.wgsl, and the two of apps/greenwave/src/cities/hong-kong/fronts.wgsl. */
const OFFICE = 72;
const SPIRE = 73;
const HALL = 75;
const OLD = 84;
const TOWER = 85;
const [PLASTER, CONCRETE, METAL, CLADDING] = [0, 4, 5, 7];

const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31) || 1;
/** Mosaic of the sixties: mint, pink, cream, sky, grey, a brown one. */
const TILES = [
  0xb9c4b4, 0xd2c4b2, 0xc9b0a4, 0xd9d3c2, 0xa9b7b9, 0xc2bfb6, 0xa8a59c, 0xcfc79f, 0x9fb0a2,
  0x8c7a6a, 0xd8d6cf, 0xb7a08c, 0x8f9da1, 0xc7b7bb,
].map(rgb);
/** Flats of the last forty years: white, sand, salmon, pale green, grey. */
const TOWERS = [
  0xe2ded2, 0xd9cdb8, 0xd6b9a6, 0xc7cfc3, 0xcfcdc9, 0xe6e1d4, 0xb9b1a4, 0xc9a893, 0xaeb6b8,
  0xdcc9a6,
].map(rgb);
const GLASS = [0x6d8794, 0x7f95a2, 0x5a6e78, 0x9aa9ad, 0x8a7a60, 0x4d6a72].map(rgb);
const ROOFS = [0x8f918f, 0xa3a5a2, 0x7d807f, 0x86756a, 0x74857c].map(rgb);
const pickOf = (list: readonly number[], r: number): number => list[Math.floor(r * list.length)]!;

/** Metres: offices of glass stand west of here and down to there along the harbour, flats elsewhere. */
const CENTRAL = 700;
const HARBOUR = 640;

/** Raised roads in the course's way, by kind and first point. */
const LEFT_OUT = new Set(RAISED.map(([kind, x, z]) => `${kind}:${x}:${z}`));

/** Upper parts of houses whose lower part the map lacks hang in the air: those stand on the ground. */
function stand(buildings: Parameters<Dress>[0]["buildings"]): void {
  const { rings, sizes, points, top, base, mark } = buildings;
  const boxes: (readonly [number, number, number, number])[] = [];
  let [ring, at] = [0, 0];
  for (const count of rings) {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = at; k < at + sizes[ring]!; k++) {
      const [x, z] = [points[k * 2]!, points[k * 2 + 1]!];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], z);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], z);
    }
    boxes.push(box);
    for (let r = 0; r < count; r++) at += sizes[ring++]!;
  }
  boxes.forEach(([x0, z0, x1, z1], b) => {
    // Lower ones are bridges between houses.
    if (base[b]! < 100 || mark[b]) return;
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const held = boxes.some(
      (o, i) =>
        i !== b &&
        base[i]! < base[b]! &&
        top[i]! >= base[b]! - 30 &&
        x > o[0] &&
        x < o[2] &&
        z > o[1] &&
        z < o[3],
    );
    if (held) return;
    base[b] = 0;
  });
}

export const dress: Dress = (tile, column, row) => {
  const { buildings, roads } = tile;
  stand(buildings);
  const [x0, z0] = cornerOf(column, row);
  const { rings, sizes, points, top, base, ground, kind, roof, roofHeight } = buildings;
  const { colour, roofColour, material, floors, mark } = buildings;
  const edges = new Uint8Array(points.length / 2);
  const things: Thing[] = [];
  const street = facing(roads);
  /** A tower's wall with a lower house at its foot would be a blank one all the way up: it has windows above it. */
  const hangs = new Uint8Array(rings.length);
  const stands: [b: number, x: number, z: number, high: number][] = [];
  let ring = 0;
  let at = 0;
  for (let b = 0; b < rings.length; b++) {
    const first = at;
    const size = sizes[ring]!;
    for (let r = rings[b]!; r > 0; r--) at += sizes[ring++]!;
    if (mark[b]) continue;
    // Its area, its longest side, its middle, the streets it looks on.
    let [area, longest, lx, lz, cx, cz] = [0, 0, 1, 0, 0, 0];
    let [near, frontage] = [99, 0];
    for (let k = 0; k < size; k++) {
      const [i, j] = [(first + k) * 2, (first + ((k + 1) % size)) * 2];
      const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
      area += (ax * bz - bx * az) / 2;
      cx += ax / size;
      cz += az / size;
      const long = Math.hypot(bx - ax, bz - az);
      if (long > longest) [longest, lx, lz] = [long, (bx - ax) / long, (bz - az) / long];
      if (long < 2.2 * UNIT) continue;
      const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
      const found = street((ax + bx) / 2 + nx * 40, (az + bz) / 2 + nz * 40, 5);
      if (found < 99) {
        edges[first + k] = CityWall.shops;
        near = Math.min(near, found);
        frontage += long;
      }
    }
    area = Math.abs(area) / UNIT ** 2;
    const [wx, wz] = [x0 * UNIT + points[first * 2]!, z0 * UNIT + points[first * 2 + 1]!];
    const seed = (salt: number): number => chance(wx, wz, salt);
    const main = near <= 5;
    // Half of them nobody measured, and the guess is low: narrow plots carry 40 to 120 m along the avenues, a little less behind them.
    if (
      floors[b] === 0 &&
      base[b] === 0 &&
      near < 99 &&
      top[b]! > 60 &&
      top[b]! < 420 &&
      area > 60 &&
      area < (main ? 1100 : 700) &&
      kind[b] !== 6 &&
      kind[b] !== 7
    ) {
      const slim = Math.min(1, 260 / area);
      const high = main
        ? 380 + 800 * seed(1) ** 1.6 * (0.45 + 0.55 * slim)
        : 260 + 520 * seed(1) ** 1.7;
      top[b] = Math.round(Math.max(top[b]!, high));
    }
    const high = top[b]! / 10;
    stands.push([b, cx, cz, high]);
    const pick = seed(3);
    const [ex, ez] = [wx / UNIT, wz / UNIT];
    const offices = ez > -900 && ez < (ex < -250 ? 900 : ex < CENTRAL ? HARBOUR : -900);
    let own: number;
    if (kind[b] === 6 && area > 700 && high < 25) own = HALL;
    else if (high > 75) own = pick < (offices ? 0.85 : area > 900 ? 0.35 : 0.05) ? SPIRE : TOWER;
    else if (area > 1400 || kind[b] === 7)
      own = pick < (offices || kind[b] === 7 ? 0.75 : 0.2) ? OFFICE : OLD;
    else if (high > 48) own = pick < (offices ? 0.3 : 0.03) ? OFFICE : pick < 0.62 ? OLD : TOWER;
    else own = pick < 0.03 ? OFFICE : OLD;
    kind[b] = own;
    // Banks and towers of glass have a lit hall there, no shops.
    if (own === SPIRE || own === OFFICE) edges.fill(0, first, first + size);
    colour[b] = pickOf(own === SPIRE ? GLASS : own === TOWER ? TOWERS : TILES, seed(4));
    roofColour[b] = pickOf(ROOFS, seed(5));
    material[b] =
      own === HALL ? METAL : own === OFFICE ? (seed(6) > 0.5 ? CLADDING : CONCRETE) : PLASTER;
    roof[b] = 0;
    roofHeight[b] = 0;
    if (own !== HALL && area > 70 && base[b] === 0 && frontage > 0)
      roofed(
        things,
        { x: cx, z: cz, ux: lx, uz: lz, long: longest, deep: (area * UNIT ** 2) / longest },
        ground[b]! + top[b]!,
        seed(8),
      );
  }
  const towers = stands.filter(([, , , high]) => high > 60);
  for (const [b, x, z, high] of stands)
    if (towers.some(([, tx, tz, t]) => high < t * 0.8 && Math.hypot(tx - x, tz - z) < 90 * UNIT))
      hangs[b] = 1;
  buildings.edges = edges;
  buildings.hangs = hangs;

  let p = 0;
  roads.sizes.forEach((size, r) => {
    const [x, z] = [x0 + roads.points[p * 2]! / UNIT, z0 + roads.points[p * 2 + 1]! / UNIT];
    if (LEFT_OUT.has(`${roads.kind[r]!}:${x}:${z}`)) roads.bridge[r] = 255;
    p += size;
  });
  return { ...tile, things: [...(tile.things ?? []), ...things] };
};
