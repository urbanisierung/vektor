import { CityThing, CityWall } from "@vektor/engine";
import { areaOf, chance, Shape } from "../pitch";
import type { Thing } from "../things";
import { Building, cornerOf, type Tile, UNIT } from "../tile";
import type { Dress } from "./index";

/** Kinds of apps/greenwave/src/cities/rome/fronts.wgsl: one more under a pitched roof. */
const Kind = {
  palazzo: 80,
  plain: 82,
  modern: 84,
  palace: 86,
  ruin: 88,
  church: 90,
} as const;
const UNDER_ROOF = 1;
/** What its fronts read from `material`. */
const FLOODED = 8;

type Pair = readonly [number, number];

/**
 * Churches that carry a dome (apps/greenwave/src/cities/rome/models/domes.ts): `under` the middles of the map's
 * buildings below it, `top` metres their walls reach, where the drum begins, `ground` their height above the sea.
 */
export const CHURCHES: readonly {
  name: string;
  x: number;
  z: number;
  under: readonly Pair[];
  top: number;
  ground: number;
}[] = [
  {
    name: "Sant'Andrea della Valle",
    x: -470,
    z: 11,
    under: [[-469.7, 18.1]],
    top: 28,
    ground: 17.2,
  },
  {
    name: "San Carlo ai Catinari",
    x: -429,
    z: 250,
    under: [[-424.9, 248.6]],
    top: 23,
    ground: 19.6,
  },
  {
    name: "Chiesa Nuova",
    x: -895,
    z: -291,
    under: [
      [-904.3, -303.2],
      [-895.8, -294.3],
    ],
    top: 24,
    ground: 17.9,
  },
  {
    name: "San Carlo al Corso",
    x: -192,
    z: -1030,
    under: [[-183.7, -1030.2]],
    top: 25,
    ground: 23.4,
  },
  {
    name: "Sant'Agnese",
    x: -617,
    z: -308,
    under: [
      [-615.5, -306.8],
      [-604.9, -307],
    ],
    top: 22,
    ground: 17.8,
  },
  {
    name: "Il Gesù",
    x: -9,
    z: 8,
    under: [
      [-0.9, 6.2],
      [-10.2, 6],
      [-42.3, -0.2],
      [12.3, 2.4],
    ],
    top: 26,
    ground: 18.8,
  },
  { name: "Santa Maria di Loreto", x: 307, z: 3, under: [[307, 3.2]], top: 16, ground: 21.7 },
  {
    name: "Santissimo Nome di Maria",
    x: 372.5,
    z: -13.5,
    under: [[372.6, -13.7]],
    top: 18,
    ground: 24.8,
  },
  { name: "Synagogue", x: -166, z: 450, under: [[-166.2, 450]], top: 22, ground: 15.1 },
  { name: "Santi Luca e Martina", x: 416, z: 316, under: [[415.9, 317.5]], top: 24, ground: 19.1 },
];

/** Great public palaces under floodlights: x, z, metres around with all buildings whose middle lies there, and their height. */
const PALACES: readonly (readonly [number, number, number, number])[] = [
  [-729, -888, 110, 27], // Palazzo di Giustizia
  [110, -15, 75, 25], // Palazzo Venezia
  [-30, -45, 40, 24], // Altieri
  [273, 344, 45, 25], // Senate on the Capitol
  [190, 395, 45, 20], // Capitoline museums
  [-680, -78, 50, 25], // Cancelleria
  [-812, 122, 45, 27], // Farnese
  [-464, -344, 40, 24], // Madama
  [-108, -555, 55, 25], // Montecitorio
  [80, -95, 55, 24], // Doria Pamphilj
];
/** Forum, Palatine and the Imperial forums, roughly. */
const RUINS: readonly (readonly Pair[])[] = [
  [
    [325, 322],
    [455, 282],
    [634, 379],
    [861, 509],
    [967, 501],
    [910, 607],
    [934, 745],
    [878, 794],
    [813, 997],
    [764, 1216],
    [406, 964],
    [301, 883],
    [341, 712],
    [423, 509],
    [317, 420],
  ],
  [
    [292, 71],
    [422, -11],
    [585, -19],
    [573, 144],
    [618, 241],
    [699, 306],
    [666, 339],
    [488, 225],
  ],
  // Baths of Caracalla.
  [
    [880, 1720],
    [1240, 1720],
    [1240, 2060],
    [880, 2060],
  ],
];
/** Where the thirties built in travertine: x, z, metres, share of the houses there. */
const MODERN: readonly (readonly [number, number, number, number])[] = [
  [-1540, -705, 260, 0.85], // Via della Conciliazione
  [-320, -1100, 150, 0.8], // Around the tomb of Augustus
  [-270, 110, 110, 0.35], // Largo Argentina
  [1050, -1100, 250, 0.6], // Via Bissolati
];

const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31);
/** Ochre, sienna, terracotta, faded rose, cream, pale yellow, orange, grey white. */
const PLASTERS = [
  0xd79a45, 0xb96c42, 0xb8634a, 0xd6937c, 0xead6a6, 0xe8c56c, 0xcf7c3e, 0xd8d0be, 0xc98336,
  0xa65a42, 0xddb377,
].map(rgb);
const TRAVERTINE = [0xe0d3b6, 0xd6c8a8, 0xe6dcc4, 0xcfc3a9].map(rgb);
const BRICKS = [0xa8603c, 0x96573a, 0xb4714a, 0x8a6248].map(rgb);
const CLAY = [0xb05a34, 0xbd6a3c, 0x9c4c30, 0xa86240, 0xc07848].map(rgb);
/** Flat roofs: old tiles and grit. */
const TERRACE = [0x8a5a44, 0x776a5e, 0x9a6a50, 0x6e655c].map(rgb);
const WHITE = rgb(0xd8cfbc);
const pickOf = (list: readonly number[], share: number): number =>
  list[Math.min(list.length - 1, Math.floor(share * list.length))]!;

function within(x: number, z: number, ring: readonly Pair[]): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) odd = !odd;
  }
  return odd;
}

const CELL = 32;
const SIDE = 1024 / CELL + 6;
/** Metres from the middle of a street within which a wall faces it. */
const REACH = 24;

/** The streets of a tile by cells of 32 m: how good the best one near a place is, 0 none, 1 a street, 2 one with shops. */
function streets({ sizes, points, kind, level }: Tile["roads"]) {
  const cells: number[][] = Array.from({ length: SIDE * SIDE }, () => []);
  const lines: number[] = [];
  let at = 0;
  for (let r = 0; r < sizes.length; at += sizes[r++]!) {
    const k = kind[r]!;
    // Footpaths are no streets.
    if (k > 7 || level[r]) continue;
    for (let i = at; i < at + sizes[r]! - 1; i++) {
      const [ax, az, bx, bz] = Array.from(points.subarray(i * 2, i * 2 + 4), (v) => v / UNIT) as [
        number,
        number,
        number,
        number,
      ];
      const n = lines.push(ax, az, bx, bz, k >= 3 && k <= 5 ? 2 : 1) - 5;
      const low = (a: number, b: number) =>
        Math.max(0, Math.floor((Math.min(a, b) - REACH) / CELL) + 3);
      const high = (a: number, b: number) =>
        Math.min(SIDE - 1, Math.floor((Math.max(a, b) + REACH) / CELL) + 3);
      for (let z = low(az, bz); z <= high(az, bz); z++)
        for (let x = low(ax, bx); x <= high(ax, bx); x++) cells[z * SIDE + x]!.push(n);
    }
  }
  /** Seen from (x, z) looking along (nx, nz). */
  return (x: number, z: number, nx: number, nz: number): number => {
    const [i, j] = [Math.floor(x / CELL) + 3, Math.floor(z / CELL) + 3];
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return 0;
    let best = 0;
    for (const n of cells[j * SIDE + i]!) {
      const [ax, az] = [lines[n]!, lines[n + 1]!];
      const [dx, dz] = [lines[n + 2]! - ax, lines[n + 3]! - az];
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
      );
      const [ox, oz] = [ax + dx * t - x, az + dz * t - z];
      const away = Math.hypot(ox, oz);
      if (away < REACH && ox * nx + oz * nz > 0.7 * away) best = Math.max(best, lines[n + 4]!);
    }
    return best;
  };
}

/** A box `wide` along `u` and `deep` across it. */
function box(
  things: Thing[],
  [x, z]: Pair,
  [ux, uz]: Pair,
  [wide, deep]: Pair,
  low: number,
  high: number,
  colour: number,
  more: Partial<Thing> = {},
): void {
  const point = (a: number, c: number): Pair => [
    Math.round((x + ux * a + uz * c) * UNIT),
    Math.round((z + uz * a - ux * c) * UNIT),
  ];
  const [w, d] = [wide / 2, deep / 2];
  things.push({
    kind: CityThing.wall,
    // Clockwise seen from above, the front first.
    rings: [[...point(-w, d), ...point(w, d), ...point(w, -d), ...point(-w, -d)]],
    low: Math.round(low),
    high: Math.round(high),
    shape: Shape.flat,
    roofHeight: 0,
    mid: point(0, 0),
    colour,
    ...more,
  });
}

/** Plastered houses under low roofs of tiles, palaces of stone, travertine of the thirties, and the ruins. */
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
    const own = (n: number): number => chance(seed, n + 90);
    let high = b.top[i]! / 10;
    const kind = b.kind[i]!;
    let [cx, cz] = [0, 0];
    for (let k = 0; k < size; k++) {
      cx += outline[k * 2]! / size / UNIT;
      cz += outline[k * 2 + 1]! / size / UNIT;
    }
    const [x, z] = [x0 + cx, z0 + cz];
    const area = areaOf(outline as unknown as number[]) / 2 / UNIT / UNIT;
    const church = CHURCHES.find((c) => c.under.some(([u, v]) => Math.hypot(x - u, z - v) < 4));
    if (church) {
      b.kind[i] = Kind.church;
      b.top[i] = church.top * 10;
      b.material[i] = FLOODED;
      b.colour[i] = pickOf(TRAVERTINE, own(2));
      b.roof[i] = Shape.flat;
      b.roofColour[i] = pickOf(TERRACE, own(1));
      continue;
    }
    // Lift shafts and stairs that the map has as houses of their own.
    if (area < 45 && high > 12 && b.base[i] === 0 && kind !== Building.civic) {
      b.mark[i] = 255;
      continue;
    }
    if (RUINS.some((r) => within(x, z, r))) {
      b.kind[i] = Kind.ruin;
      b.material[i] = 0;
      b.colour[i] = pickOf(BRICKS, own(2));
      b.roofColour[i] = pickOf(BRICKS, own(1));
      b.roof[i] = Shape.flat;
      continue;
    }
    b.roofColour[i] = pickOf(TERRACE, own(1));
    const palace = PALACES.find(([u, v, reach]) => Math.hypot(x - u, z - v) < reach);
    if (palace && high > 5.5) {
      // Low parts stay: the yards and terraces of a great house.
      if (area > 300 && high > 9) b.top[i] = Math.max(b.top[i]!, palace[3] * 10);
      b.kind[i] = Kind.palace;
      b.material[i] = FLOODED;
      b.colour[i] = TRAVERTINE[palace[0] === -729 ? 0 : Math.floor(own(2) * 4)]!;
      b.roof[i] = Shape.flat;
      continue;
    }
    // The map calls some great houses sheds.
    if (
      high < 5.5 ||
      area < 25 ||
      (area < 400 && (kind === Building.shed || kind === Building.garage))
    ) {
      b.colour[i] = pickOf(TRAVERTINE, own(2));
      continue;
    }
    // Towers and the like: brick without much on it.
    if (high > 38) {
      b.kind[i] = Kind.church;
      b.material[i] = 0;
      b.colour[i] = pickOf(TRAVERTINE, own(2));
      continue;
    }
    const prati = x < -300 && z < -900;
    const thirties = MODERN.some(
      ([u, v, reach, share]) => Math.hypot(x - u, z - v) < reach && own(7) < share,
    );
    const roll = own(3);
    const style =
      thirties || roll > 0.95
        ? Kind.modern
        : kind === Building.civic || roll < (area > 500 ? 0.45 : 0.16)
          ? Kind.palazzo
          : Kind.plain;
    b.material[i] = 0;
    b.colour[i] = pickOf(style === Kind.modern ? TRAVERTINE : PLASTERS, own(2));

    // Which walls look at a street: shops there and one door.
    let [front, most, best] = [-1, 0, 0];
    for (let k = 0; k < size; k++) {
      const n = (k + 1) % size;
      const [ax, az] = [outline[k * 2]! / UNIT, outline[k * 2 + 1]! / UNIT];
      const [dx, dz] = [outline[n * 2]! / UNIT - ax, outline[n * 2 + 1]! / UNIT - az];
      const long = Math.hypot(dx, dz);
      if (long < 2.5) continue;
      const street = near(ax + dx / 2, az + dz / 2, dz / long, -dx / long);
      if (!street) continue;
      if (street === 2 || own(5) < 0.55) edges[from + k] = CityWall.shops;
      if (street > best || (street === best && long > most))
        [front, most, best] = [k, long, street];
    }
    if (front >= 0) edges[from + front]! |= CityWall.front;
    // The map guesses many heights: a house at a street in Rome has five storeys or so.
    if (front >= 0 && area > 110 && high < 14) {
      high = Math.round(prati ? 20 + own(8) * 5 : 15 + own(8) * 7);
      b.top[i] = high * 10;
    }
    const pitched = style !== Kind.modern && area < 1600 && high > 8 && own(4) < 0.82;
    b.kind[i] = style + (pitched ? UNDER_ROOF : 0);
    b.roof[i] = Shape.flat;
    if (pitched) {
      b.roof[i] = b.rings[i] === 1 && size <= 6 ? Shape.hipped : Shape.gabled;
      b.roofHeight[i] = Math.round(16 + own(9) * 10);
      b.roofColour[i] = pickOf(CLAY, own(1));
      b.roofTurn[i] = 0;
    }
    if (front < 0 || high < 11 || own(6) > (pitched ? 0.3 : 0.55)) continue;
    // One chimney, or on a terrace a room with a little roof. Every one costs memory.
    const n = (front + 1) % size;
    const [ax, az] = [outline[front * 2]! / UNIT, outline[front * 2 + 1]! / UNIT];
    const [ux, uz] = [
      (outline[n * 2]! / UNIT - ax) / most,
      (outline[n * 2 + 1]! / UNIT - az) / most,
    ];
    const top = b.ground[i]! + b.top[i]!;
    const along = most * (0.2 + 0.6 * own(10));
    const inward = pitched ? 2.2 : 3.5;
    const where: Pair = [ax + ux * along - uz * inward, az + uz * along + ux * inward];
    if (pitched) box(things, where, [ux, uz], [0.7, 1.1], top - 18, top + 8, b.colour[i]!);
    else if (most > 7)
      box(things, where, [ux, uz], [3.6, 3], top - 1, top + 27, WHITE, {
        shape: Shape.gabled,
        roofHeight: 6,
      });
  }
  return { ...tile, buildings: { ...b, edges }, things };
};
