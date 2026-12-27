/**
 * Sydney: yellow sandstone and brick under towers of concrete and glass in the centre, awnings over every pavement; cottages, pubs with iron
 * verandas and long wharves of timber around the Rocks; suburbs under red tiles beyond.
 */
import { CityThing, CityWall } from "@vektor/engine";
import { Shape } from "../pitch";
import type { Thing } from "../things";
import { cornerOf, UNIT } from "../tile";
import type { Dress } from "./index";
import { chance, facing, roofed } from "./tokyo";

/** Kinds of city_town.wgsl, and what walls are made of there. */
const Kind = {
  home: 64,
  terrace: 65,
  villa: 66,
  block: 68,
  flats: 70,
  store: 71,
  office: 72,
  spire: 73,
  works: 74,
  hall: 75,
} as const;
const Wall = {
  plaster: 0,
  brick: 1,
  boards: 3,
  concrete: 4,
  metal: 5,
  ashlar: 6,
  cladding: 7,
} as const;

const rgb = (hex: number): number =>
  ((hex >> 8) & 0xf800) | ((hex >> 5) & 0x7e0) | ((hex >> 3) & 31) || 1;
const SANDSTONE = [0xd9b67c, 0xcfa566, 0xe0c08c, 0xc79a5e, 0xd4ae78, 0xbf9360].map(rgb);
const BRICK = [0x9a4f38, 0x8b4431, 0xa65c40, 0x7a3e30, 0xb0705a].map(rgb);
const PALE = [0xe8e2d4, 0xdcd5c6, 0xd2ccc0, 0xf0ebe0, 0xc9c0ae].map(rgb);
const GLASS = [0x5f8296, 0x4c6b7d, 0x7d98a4, 0x3e5564, 0x8a7a62, 0x6d8c8a].map(rgb);
const TIMBER = [0xe6dcc0, 0xb9c4a8, 0xd8c79a, 0x9fb0a0].map(rgb);
const SIGNS = [0x1d4d7a, 0x7c1f24, 0x1f5a3c, 0x27272b, 0xb3752a, 0x5b2a5e].map(rgb);
const TILES = [0xb4532f, 0xa84a2c, 0xc2643c, 0x9b4630, 0x6d6560].map(rgb);
const SHEETS = [0x8a9296, 0x6f777b, 0x9a5a48, 0xa7aeb0].map(rgb);
const FLAT = [0xa8a39a, 0x8d8a84, 0xb9b4aa, 0x77746f].map(rgb);

/** The corners of the race's course on the ground, x and z in metres: only near it there are awnings and verandas. */
const COURSE = [
  [-451, 1226],
  [-232, 1197],
  [331, 1301],
  [360, 1040],
  [290, 850],
  [359, 142],
  [-126, 190],
  [-119, 30],
  [-16, -306],
  [-34, -653],
  [100, -760],
  [21, -885],
  [-172, -702],
  [-494, -554],
  [-585, -457],
  [-556, 73],
  [-527, 535],
  [-390, 520],
  [-325, 197],
] as const;
const fromCourse = (x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < COURSE.length; i++) {
    const [[ax, az], [bx, bz]] = [COURSE[i - 1]!, COURSE[i]!];
    const [ux, uz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    best = Math.min(best, Math.hypot(ax + ux * t - x, az + uz * t - z));
  }
  return best;
};
/** Where something stands. */
const isRocks = (x: number, z: number): boolean => x > -480 && x < 70 && z < -40 && z > -640;
const isWharf = (x: number, z: number): boolean => x > -560 && x < -20 && z <= -600 && z > -960;
const isCentre = (x: number, z: number): boolean => x > -760 && x < 460 && z >= -120 && z < 1800;

/** From here on a house is a tower, metres. */
const TOWER = 40;

interface Style {
  kind: number;
  colour: readonly number[];
  stuff: number;
}
const style = (kind: number, colour: readonly number[], stuff: number): Style => ({
  kind,
  colour,
  stuff,
});
/** `r`: 0 to 1, by the house. Metres. */
function styleOf(x: number, z: number, high: number, area: number, r: number): Style {
  if (isWharf(x, z) && area > 500) return style(Kind.works, TIMBER, Wall.boards);
  if (isRocks(x, z) && high < 26) {
    if (area > 420)
      return r < 0.6
        ? style(Kind.block, SANDSTONE, Wall.ashlar)
        : style(Kind.works, BRICK, Wall.brick);
    return r < 0.45
      ? style(Kind.terrace, SANDSTONE, Wall.ashlar)
      : r < 0.8
        ? style(Kind.terrace, BRICK, Wall.brick)
        : style(Kind.terrace, PALE, Wall.plaster);
  }
  if (high > 48)
    return r < 0.62
      ? style(Kind.spire, GLASS, Wall.metal)
      : r < 0.9
        ? style(Kind.office, PALE, Wall.concrete)
        : style(Kind.flats, PALE, Wall.concrete);
  if (isCentre(x, z)) {
    if (high > 24)
      return r < 0.34
        ? style(Kind.block, SANDSTONE, Wall.ashlar)
        : r < 0.52
          ? style(Kind.office, BRICK, Wall.brick)
          : style(Kind.office, PALE, r < 0.75 ? Wall.cladding : Wall.concrete);
    if (area > 1800)
      return r < 0.5
        ? style(Kind.store, SANDSTONE, Wall.ashlar)
        : style(Kind.office, PALE, Wall.cladding);
    return r < 0.55
      ? style(Kind.block, SANDSTONE, Wall.ashlar)
      : r < 0.8
        ? style(Kind.block, BRICK, Wall.brick)
        : style(Kind.block, PALE, Wall.plaster);
  }
  if (area > 1600)
    return high < 12 ? style(Kind.hall, PALE, Wall.metal) : style(Kind.office, PALE, Wall.cladding);
  if (high > 12)
    return r < 0.5 ? style(Kind.flats, BRICK, Wall.brick) : style(Kind.flats, PALE, Wall.plaster);
  if (area < 130)
    return style(Kind.terrace, r < 0.45 ? BRICK : PALE, r < 0.45 ? Wall.brick : Wall.plaster);
  return r < 0.6 ? style(Kind.villa, BRICK, Wall.brick) : style(Kind.villa, PALE, Wall.plaster);
}

/** A slab along the wall from a to b, out of it by `out` points, from `low` to `high` decimetres above the sea. */
function slab(
  things: Thing[],
  kind: number,
  wall: readonly number[],
  from: number,
  out: number,
  low: number,
  high: number,
  colour: number,
): void {
  const [ax, az, bx, bz] = wall as [number, number, number, number];
  const long = Math.hypot(bx - ax, bz - az);
  const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
  const at = (x: number, z: number, d: number): [number, number] => [
    Math.round(x + nx * d),
    Math.round(z + nz * d),
  ];
  things.push({
    kind,
    shape: 0,
    rings: [[...at(ax, az, from), ...at(ax, az, out), ...at(bx, bz, out), ...at(bx, bz, from)]],
    low,
    high,
    roofHeight: 0,
    mid: [Math.round((ax + bx) / 2), Math.round((az + bz) / 2)],
    colour,
  });
}

export const dress: Dress = (tile, column, row) => {
  const { buildings, roads } = tile;
  const [x0, z0] = cornerOf(column, row);
  const {
    rings,
    sizes,
    points,
    top,
    base,
    ground,
    kind,
    roof,
    roofHeight,
    colour,
    roofColour,
    material,
    mark,
  } = buildings;
  const edges = new Uint8Array(points.length / 2);
  const things: Thing[] = [];
  const street = facing(roads);
  /** A wall with a lower house at its foot would be a blank one all the way up: a tower has windows above it. */
  const hangs = new Uint8Array(rings.length);
  const towers: [x: number, z: number, high: number][] = [];
  const lower: [b: number, x: number, z: number, high: number][] = [];
  let [ring, at] = [0, 0];
  for (let b = 0; b < rings.length; b++) {
    const first = at;
    const size = sizes[ring]!;
    for (let r = rings[b]!; r > 0; r--) at += sizes[ring++]!;
    if (mark[b]) continue;
    const [px, pz] = [points[first * 2]!, points[first * 2 + 1]!];
    const [x, z] = [x0 + px / UNIT, z0 + pz / UNIT];
    const seed = (salt: number): number => chance(x0 * UNIT + px, z0 * UNIT + pz, salt);
    const near = fromCourse(x, z);
    const high = top[b]! / 10;
    const shows = near < 70 && base[b] === 0;
    let [area, longest, lx, lz, cx, cz, frontage] = [0, 0, 1, 0, 0, 0, 0];
    const walls: number[][] = [];
    let door = -1;
    let widest = 0;
    for (let k = 0; k < size; k++) {
      const [i, j] = [(first + k) * 2, (first + ((k + 1) % size)) * 2];
      const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
      area += (ax * bz - bx * az) / 2;
      cx += ax / size;
      cz += az / size;
      const long = Math.hypot(bx - ax, bz - az);
      if (long > longest) [longest, lx, lz] = [long, (bx - ax) / long, (bz - az) / long];
      if (long < 2.4 * UNIT) continue;
      const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
      const found = street((ax + bx) / 2 + nx * 40, (az + bz) / 2 + nz * 40, 5);
      if (found === 99) continue;
      frontage += long;
      if (long > widest) [widest, door] = [long, first + k];
      if (found < 6 || isCentre(x, z)) {
        edges[first + k] = CityWall.shops;
        if (long > 5 * UNIT) walls.push([ax, az, bx, bz]);
      }
    }
    area = Math.abs(area) / UNIT ** 2;
    if (high > TOWER) towers.push([cx, cz, high]);
    lower.push([b, cx, cz, high]);
    if (door >= 0) edges[door]! |= CityWall.front;
    const pick = <T>(list: readonly T[], salt: number): T =>
      list[Math.floor(seed(salt) * list.length)]!;
    const s = styleOf(x, z, high, area, seed(1));
    const glazed = s.kind === Kind.spire;
    // The map's own colours are kept, but those of glass are the sky's.
    if (!colour[b] || glazed || s.stuff === Wall.ashlar) colour[b] = pick(s.colour, 2);
    kind[b] = s.kind;
    material[b] = s.stuff;
    const simple = rings[b] === 1 && size <= 10 && area > 30;
    const small = s.kind === Kind.terrace || s.kind === Kind.villa || s.kind === Kind.home;
    if (s.kind === Kind.works && s.stuff === Wall.boards && size <= 14) {
      roof[b] = Shape.gabled;
      roofHeight[b] = 28;
      roofColour[b] = pick(SHEETS, 3);
    } else if (small && simple) {
      roof[b] = seed(4) < 0.6 ? Shape.hipped : Shape.gabled;
      roofHeight[b] = Math.min(24, Math.round(high * 3));
      roofColour[b] = pick(isRocks(x, z) ? SHEETS : TILES, 3);
    } else {
      roof[b] = Shape.flat;
      roofHeight[b] = 0;
      roofColour[b] = pick(FLAT, 3);
    }
    if (!small && area > 60 && high > 9 && base[b] === 0 && frontage > 0 && s.kind !== Kind.works)
      roofed(
        things,
        { x: cx, z: cz, ux: lx, uz: lz, long: longest, deep: (area * UNIT ** 2) / longest },
        ground[b]! + top[b]!,
        seed(5),
      );
    if (!shows || high < 5 || s.kind === Kind.works || s.kind === Kind.hall) continue;
    const foot = ground[b]!;
    // A pub or a shop with an iron veranda over the pavement, or the plain awning with its lit edge.
    const veranda = isRocks(x, z) && high < 14 && high > 6.5 && seed(6) < 0.6;
    for (const wall of walls) {
      if (seed(7) > 0.82) continue;
      const paint = pick(SIGNS, 8);
      const deep = 2.1 * UNIT;
      slab(things, CityThing.sign, wall, 0, deep, foot + 33, foot + 38, paint);
      if (!veranda) continue;
      slab(things, CityThing.railing, wall, deep - 3, deep, foot + 38, foot + 48, pick(TIMBER, 9));
      slab(things, CityThing.plain, wall, 0, deep, foot + 65, foot + 67, pick(SHEETS, 9));
    }
  }
  for (const [b, x, z, high] of lower)
    if (towers.some(([tx, tz, t]) => high < t * 0.8 && Math.hypot(tx - x, tz - z) < 90 * UNIT))
      hangs[b] = 1;
  buildings.edges = edges;
  buildings.hangs = hangs;
  return { ...tile, things: [...(tile.things ?? []), ...things] };
};
