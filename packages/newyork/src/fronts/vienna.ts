import { CityThing, CityWall } from "@vektor/engine";
import { areaOf, bearing, chance, Shape } from "../pitch";
import type { Thing } from "../things";
import { Area, Building, cornerOf, UNIT } from "../tile";
import type { Dress } from "./index";
import { box, streets } from "./paris";

/** Kinds of apps/greenwave/src/cities/vienna/fronts.wgsl: one more under a pitched roof. */
const Kind = { stucco: 80, plain: 82, wagner: 84, palace: 86, stall: 88 } as const;
const UNDER_ROOF = 1;
/** What its fronts read from `material`. */
const [TILES, MEDALS, FLOODED] = [1, 2, 8] as const;
/** Kinds of city_town.wgsl for what is of today. */
const [FLATS, OFFICE, SPIRE] = [70, 72, 73] as const;
const [CONCRETE, CLADDING] = [4, 7] as const;
/** A mark that no model has: left out. */
const GONE = 255;

/** Under floodlights: x, z and metres around with all buildings whose middle lies there. */
const PALACES: readonly (readonly [number, number, number])[] = [
  [1262, -20, 72], // Opera
  [715, -95, 62], // Museum of art
  [582, -245, 62], // Museum of nature
  [985, -265, 85], // Neue Burg
  [1010, -380, 70],
  [1082, -358, 60],
  [482, -566, 82], // Parliament
  [396, -871, 88], // Town hall
  [702, -810, 72], // Burgtheater
  [600, -1126, 88], // University
  [530, -1380, 48], // Votive church
  [1090, -1339, 62], // Stock exchange
  [1229, -1464, 40], // Palais Hansen
  [387, -383, 60], // Palace of justice
  [1569, -611, 62], // Cathedral
  [1474, 523, 45], // St Charles's
];
/** Walls without rows of windows: the shader's plain stone under floodlights. */
const CHURCHES = [
  [530, -1380, 48],
  [1569, -611, 62],
  [1474, 523, 45],
] as const;
/** The two houses of Otto Wagner beside the market, the same by the others of their kind. */
const WAGNER = [
  [557.1, 592.1, TILES],
  [616.5, 581.4, MEDALS],
] as const;
/** The market lies between these two points, metres to both sides. */
const MARKET = { from: [530, 665], to: [985, 395], half: 34 } as const;
/** Halls that stood on the squares for some years only, a kiosk in the course, shops around a tower that take its windows, and pavilions before the great wheel: x, z, reach, up to which height. */
const REMOVED = [
  [773.7, -414.4, 3, 99],
  [712.5, -438.5, 3, 99],
  [1911.6, -1990.8, 8, 99],
  [-1208, 1956, 12, 5],
  [2965, -1584, 24, 8],
  [2980, -1614, 24, 8],
] as const;
/** The office tower at the canal: the map has it as low as its hall. */
const TOWER = [1316.7, -1504.7, 73] as const;
/** Every 110 m a point of the game's course, x and z. */
const COURSE: readonly (readonly [number, number])[] = [
  [-1678, 1965],
  [-1660, 2074],
  [-1554, 2106],
  [-1444, 2083],
  [-1346, 2030],
  [-1266, 1953],
  [-1197, 1865],
  [-1143, 1766],
  [-1076, 1678],
  [-984, 1615],
  [-875, 1595],
  [-763, 1585],
  [-651, 1575],
  [-540, 1564],
  [-430, 1543],
  [-321, 1517],
  [-213, 1487],
  [-105, 1459],
  [-5, 1411],
  [69, 1327],
  [122, 1229],
  [150, 1121],
  [149, 1009],
  [150, 898],
  [200, 799],
  [284, 725],
  [386, 679],
  [493, 646],
  [600, 613],
  [703, 570],
  [793, 505],
  [882, 437],
  [969, 366],
  [1053, 292],
  [1124, 207],
  [1164, 102],
  [1109, 6],
  [1003, -30],
  [900, -72],
  [825, -155],
  [751, -239],
  [676, -323],
  [602, -406],
  [580, -516],
  [602, -626],
  [624, -736],
  [646, -846],
  [667, -955],
  [689, -1065],
  [719, -1172],
  [810, -1238],
  [902, -1301],
  [994, -1364],
  [1086, -1428],
  [1179, -1491],
  [1189, -1601],
  [1278, -1668],
  [1350, -1754],
  [1429, -1832],
  [1499, -1919],
  [1571, -2005],
  [1643, -2090],
  [1717, -2174],
  [1800, -2100],
  [1877, -2019],
  [1958, -1943],
  [2043, -1871],
  [2123, -1794],
  [2178, -1890],
  [2210, -1998],
  [2241, -2105],
  [2346, -2069],
  [2434, -2000],
  [2529, -1943],
  [2640, -1957],
  [2750, -1973],
  [2824, -1887],
  [2854, -1781],
  [2848, -1667],
  [2917, -1578],
  [2944, -1562],
];
/** Metres: houses farther from all of them have flat roofs and no chimneys, and low ones in courtyards are left out. Every word counts on a phone. */
const SEEN = 150;
const COURT = 16;
/** Islands of grass of the crossings by the canal, by their first corner: the course goes over them. */
const ISLANDS: readonly (readonly [number, number])[] = [
  [1735.5, -2173],
  [1752.1, -2176.3],
  [1798.4, -2104.8],
  [1849.8, -2048],
  [1971.4, -1942.3],
  [1975.3, -1932],
];
/** Streets by the canal under the course, by their first corner. Small streets have a strip of grass, which would lie in the lanes. */
const QUAY: readonly (readonly [number, number])[] = [
  [1793, -2104],
  [1857, -2034],
  [1898, -1993],
];
/** The halls of the station at the finish, glass and metal of today: `models/praterstern.ts` has its front. */
const STATION: readonly (readonly [number, number, number])[] = [
  [2985, -1725, 8],
  [2945, -1687, 8],
  [3033, -1730, 8],
];
/** Gun tower of the war, bare concrete. */
const BUNKERS = [
  [1579, -2534, 40],
  [2000, -2560, 60],
] as const;

const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31);
/** Cream, the yellow of Schönbrunn, white, grey, a little green and pink. */
const STUCCOS = [
  0xe9dfc6, 0xdcc083, 0xe6e2d8, 0xd6cfc0, 0xe4d3a6, 0xcfd3c2, 0xdfc4ae, 0xd9d6cf, 0xead9b4,
].map(rgb);
const PALE = [0xe8e0cc, 0xdfd6c2, 0xe6dcc4].map(rgb);
const ROOFS = [0x7c4636, 0x6d4438, 0x57504c, 0x8a5240, 0x4b4a4c].map(rgb);
const COPPER = rgb(0x6f9a86);
const WHITE = rgb(0xdcd6c8);
const CLAY = rgb(0xa8583a);
const GREEN = rgb(0x4e6a55);
const GREY = rgb(0x8d8a83);
const pickOf = (list: readonly number[], share: number): number =>
  list[Math.min(list.length - 1, Math.floor(share * list.length))]!;
const within = (
  list: readonly (readonly [number, number, number])[],
  x: number,
  z: number,
): boolean => list.some(([px, pz, reach]) => Math.hypot(x - px, z - pz) < reach);
const inMarket = (x: number, z: number): boolean => {
  const { from, to, half } = MARKET;
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dz);
  const along = ((x - from[0]) * dx + (z - from[1]) * dz) / long;
  const across = ((x - from[0]) * dz - (z - from[1]) * dx) / long;
  return along > 0 && along < long && Math.abs(across) < half;
};

/** Stucco of the Ring's time under red and grey roofs, palaces under floodlights, the market's stalls, two houses of Otto Wagner. */
export const dress: Dress = (tile, column, row) => {
  const b = tile.buildings;
  const near = streets(tile.roads);
  const [x0, z0] = cornerOf(column, row);
  const edges = new Uint8Array(b.points.length / 2);
  const things: Thing[] = [...(tile.things ?? [])];
  let [ring, at] = [0, 0];
  for (let i = 0; i < b.rings.length; i++) {
    const size = b.sizes[ring]!;
    const from = at;
    const outline = b.points.subarray(from * 2, (from + size) * 2);
    for (let r = b.rings[i]!; r > 0; r--) at += b.sizes[ring++]!;
    if (b.mark[i]) continue;
    // The same in every tile and on every load.
    const seed = (Math.imul(outline[0]!, 40503) ^ Math.imul(outline[1]!, 7919) ^ size) >>> 0;
    const own = (n: number): number => chance(seed, n + 80);
    let [cx, cz] = [x0, z0];
    for (let k = 0; k < size; k++) {
      cx += outline[k * 2]! / size / UNIT;
      cz += outline[k * 2 + 1]! / size / UNIT;
    }
    if (
      REMOVED.some(([x, z, reach, up]) => Math.hypot(cx - x, cz - z) < reach && b.top[i]! < up * 10)
    ) {
      b.mark[i] = GONE;
      continue;
    }
    if (Math.hypot(cx - TOWER[0], cz - TOWER[1]) < 3) {
      b.top[i] = TOWER[2] * 10;
      b.kind[i] = OFFICE;
      b.material[i] = CONCRETE;
      b.colour[i] = PALE[0]!;
      continue;
    }
    let high = b.top[i]! / 10;
    const kind = b.kind[i]!;
    const area = areaOf(outline as unknown as number[]) / 2 / UNIT / UNIT;
    const lone = b.roof[i] === Shape.flat && b.base[i] === 0;
    b.roofColour[i] = pickOf(ROOFS, own(1));
    if (within(STATION, cx, cz)) {
      b.kind[i] = OFFICE;
      b.material[i] = CLADDING;
      b.colour[i] = GREY;
      continue;
    }
    if (within(BUNKERS, cx, cz)) {
      b.colour[i] = b.roofColour[i] = GREY;
      b.kind[i] = Building.stone;
      continue;
    }
    if (within(PALACES, cx, cz)) {
      // The Opera's great roof is a vault with a long ridge, not a dome.
      if (b.roof[i] === Shape.dome && Math.hypot(cx - 1272, cz + 36) < 6) b.roof[i] = Shape.round;
      b.roofColour[i] = COPPER;
      b.colour[i] = PALE[1]!;
      // Turrets, buttresses and gables have no windows.
      const small = area < 90 || high < 9 || within(CHURCHES, cx, cz);
      b.kind[i] = Kind.palace + (b.roof[i] || high < 15 || small ? UNDER_ROOF : 0);
      b.material[i] = FLOODED;
      continue;
    }
    if (high < 8 && inMarket(cx, cz)) {
      b.kind[i] = Kind.stall + UNDER_ROOF;
      // The engine adds 1.4 m of parapet to a flat roof of this kind.
      b.top[i] = b.roof[i] ? 46 : 24;
      if (b.roof[i]) b.roofHeight[i] = 12;
      b.colour[i] = GREEN;
      b.roofColour[i] = pickOf([GREEN, GREY, COPPER], own(2));
      for (let k = 0; k < size; k++) edges[from + k] = CityWall.shops;
      continue;
    }
    // Lift shafts and stairs that the map has as houses of their own.
    if (area < 45 && high > 12 && b.base[i] === 0 && kind !== Building.civic) {
      b.mark[i] = GONE;
      continue;
    }
    // Ways down to the underground, sheds, kiosks: bare boxes beside the course.
    if (high < 5.5 && area < 160) {
      b.mark[i] = GONE;
      continue;
    }
    if (high < 5.5 || area < 25 || kind === Building.shed || kind === Building.garage) {
      b.colour[i] = pickOf(PALE, own(2));
      continue;
    }
    if (kind === Building.civic) {
      b.kind[i] = Kind.palace + UNDER_ROOF;
      b.material[i] = 0;
      b.colour[i] = pickOf(STUCCOS, own(2));
      continue;
    }
    if (high > 40) {
      b.kind[i] = high > 80 ? SPIRE : own(3) < 0.5 ? FLATS : OFFICE;
      b.material[i] = own(4) < 0.6 ? CONCRETE : CLADDING;
      b.colour[i] = pickOf(PALE, own(2));
      continue;
    }
    const away = COURSE.every(([x, z]) => Math.hypot(cx - x, cz - z) > SEEN);
    if (away && b.roof[i]) {
      b.roof[i] = Shape.flat;
      b.roofHeight[i] = 0;
    }
    const wagner = WAGNER.find(([x, z]) => Math.hypot(cx - x, cz - z) < 3);
    const roll = own(3);
    const style = wagner
      ? Kind.wagner
      : high < 12
        ? Kind.plain
        : roll < 0.66
          ? Kind.stucco
          : roll < 0.92
            ? Kind.plain
            : Kind.wagner;
    if (wagner) {
      b.top[i] = 236;
      high = 23.6;
    }
    b.kind[i] = style + (high < 11.5 || b.roof[i] ? UNDER_ROOF : 0);
    b.material[i] = wagner?.[2] ?? 0;
    b.colour[i] = wagner ? PALE[0]! : pickOf(STUCCOS, own(2));

    // Which walls look at a street: shops there, one door, and the roof falls that way.
    let [front, most, best] = [-1, 0, 0];
    for (let k = 0; k < size; k++) {
      const n = (k + 1) % size;
      const [ax, az] = [outline[k * 2]! / UNIT, outline[k * 2 + 1]! / UNIT];
      const [dx, dz] = [outline[n * 2]! / UNIT - ax, outline[n * 2 + 1]! / UNIT - az];
      const long = Math.hypot(dx, dz);
      if (long < 2.5) continue;
      const street = near(ax + dx / 2, az + dz / 2, dz / long, -dx / long);
      if (!street) continue;
      if (street === 2 ? own(5) < 0.8 : street === 1 && own(5) < 0.22)
        edges[from + k] = CityWall.shops;
      if (street > best || (street === best && long > most))
        [front, most, best] = [k, long, street];
    }
    if (front < 0) {
      // Low houses in courtyards: nobody on the street sees them, and all words of all houses are memory on a phone.
      if (high < COURT && away) b.mark[i] = GONE;
      continue;
    }
    edges[from + front]! |= CityWall.front;
    const n = (front + 1) % size;
    const [ax, az] = [outline[front * 2]! / UNIT, outline[front * 2 + 1]! / UNIT];
    const [ux, uz] = [
      (outline[n * 2]! / UNIT - ax) / most,
      (outline[n * 2 + 1]! / UNIT - az) / most,
    ];
    const [nx, nz] = [uz, -ux];
    let [deep, wide] = [0, 0];
    for (let k = 0; k < size; k++) {
      const [x, z] = [outline[k * 2]! / UNIT - ax, outline[k * 2 + 1]! / UNIT - az];
      deep = Math.max(deep, -(x * nx + z * nz));
      wide = Math.max(wide, Math.abs(x * ux + z * uz));
    }
    // The map knows that it is pitched, not how: along the street, never as steep as a guess from its width.
    if (b.roof[i] && !b.roofHeight[i]) {
      const rise = Math.round(10 * Math.min(5, 1.5 + deep * 0.22));
      if (b.roof[i] === Shape.gabled || b.roof[i] === Shape.hipped) b.roofTurn[i] = bearing(nx, nz);
      b.roofHeight[i] = rise;
      b.top[i]! += Math.round(rise * 0.6);
    }
    const plain = b.rings[i] === 1 && size <= 12 && area > 0.72 * deep * wide;
    if (lone && plain && !away && deep > 6 && deep < 26 && high > 9) {
      // Its walls keep their height, the roof comes on top.
      const rise = Math.round(10 * Math.min(6.5, 1.6 + deep * 0.24));
      b.kind[i] = style + UNDER_ROOF;
      b.roof[i] = Shape.gabled;
      b.roofHeight[i] = rise;
      b.top[i]! += Math.round(rise * 0.6);
      b.roofTurn[i] = bearing(nx, nz);
    }
    if (away || high < 11 || own(6) < (best < 2 ? 0.55 : 0.2)) continue;
    // A chimney stack on the wall between two houses; every one costs memory.
    const top = b.ground[i]! + b.top[i]!;
    const inward = Math.min(deep * 0.42, 6);
    const [x, z] = [ax + ux * 0.45 - nx * inward, az + uz * 0.45 - nz * inward];
    box(things, CityThing.wall, [x, z], [ux, uz], 0.6, 2, top - 30, top + 9, WHITE);
    if (best === 2)
      box(things, CityThing.wall, [x, z], [ux, uz], 0.3, 1.6, top + 9, top + 13, CLAY);
  }
  const { areas, roads } = tile;
  let first = 0;
  roads.sizes.forEach((size, i) => {
    const [x, z] = [x0 + roads.points[first * 2]! / UNIT, z0 + roads.points[first * 2 + 1]! / UNIT];
    if (roads.kind[i] === 6 && QUAY.some(([a, c]) => Math.hypot(a - x, c - z) < 1.5))
      roads.kind[i] = 5;
    first += size;
  });
  [ring, at] = [0, 0];
  for (let i = 0; i < areas.rings.length; i++) {
    const [x, z] = [x0 + areas.points[at * 2]! / UNIT, z0 + areas.points[at * 2 + 1]! / UNIT];
    if (areas.kind[i] === Area.grass && ISLANDS.some(([a, c]) => Math.hypot(a - x, c - z) < 0.5))
      areas.kind[i] = Area.paved;
    for (let r = areas.rings[i]!; r > 0; r--) at += areas.sizes[ring++]!;
  }
  return { ...tile, buildings: { ...b, edges }, things };
};
