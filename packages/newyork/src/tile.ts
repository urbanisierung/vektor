/** Reads the files that tool/build.py writes; the README describes them. */
import type { Thing } from "./things";

export const TILE = 1024;
export const COLUMNS = 40;
export const HALF = (TILE * COLUMNS) / 2;
/** Points are this many steps per metre. */
export const UNIT = 8;
const MAGIC = 0x3243594e;
const SECTIONS = 28;
const HEAD = 4 * (1 + SECTIONS);

/** What covers the land. */
export const Area = {
  town: 0,
  water: 1,
  grass: 2,
  wood: 3,
  sand: 4,
  pitch: 5,
  paved: 6,
  pier: 7,
  marsh: 8,
  cemetery: 9,
  rail: 10,
  rock: 11,
  pool: 12,
  runway: 13,
  // These only in the tiles: `Land.cover` has parking as paved and the others as pitch.
  parking: 14,
  baseball: 15,
  tennis: 16,
  basketball: 17,
  // Not in New York: fields with hedges, and thin grass with low bushes.
  farm: 18,
  heath: 19,
  // Plots of made up towns.
  lawn: 20,
  /** Flowers between the grass. */
  bed: 21,
  gravel: 22,
  /** Turned over: building sites, vegetables. */
  earth: 23,
  /** Small stones of drives and yards. */
  setts: 24,
  deck: 25,
  /** Slabs before halls and towers. */
  forecourt: 26,
  /** Around towns that lie in the country: vines and fruit trees in rows, small gardens side by side. */
  vineyard: 27,
  orchard: 28,
  allotments: 29,
  /** Of glaciers. */
  ice: 30,
} as const;
/**
 * `Tile.roads.extra`, of streets to be marked as in Europe: the game's kind of road + 1 in the low byte, then what
 * waits at the start and at the end (0 nothing, 1 give way, 2 stop line, 3 roundabout ahead), and which sides there
 * have a road that leaves (seen along the points). `startBack` and `endBack`: half metres to keep clear of the node,
 * 7 bits each; the painter does not get those.
 */
export const Extra = {
  kind: 0xff,
  start: 8,
  end: 10,
  ring: 1 << 12,
  startLeft: 1 << 13,
  startRight: 1 << 14,
  endLeft: 1 << 15,
  endRight: 1 << 16,
  startBack: 17,
  endBack: 24,
} as const;
/** What a building looks like; guessed from its use, size and height. */
export const Building = {
  house: 0,
  row: 1,
  masonry: 2,
  tower: 3,
  glass: 4,
  stone: 5,
  shed: 6,
  civic: 7,
  garage: 8,
} as const;

/** What a front is made of, where the map knows. */
export const Stuff = {
  unknown: 0,
  brick: 1,
  stone: 2,
  concrete: 3,
  glass: 4,
  metal: 5,
  wood: 6,
  plaster: 7,
  brownstone: 8,
} as const;

/** Outlines: polygons of one ring or more, x and z in turn. */
export interface Rings {
  /** Rings per polygon, the outside first. */
  rings: Uint16Array;
  /** Points per ring. */
  sizes: Uint16Array;
  /** x, z, x, z ... in 1/UNIT metres from the tile's corner. */
  points: Int16Array;
}
/** What tells the streets and marks of another real city, on the same grid of tiles, from New York's. */
export interface Town {
  /** Whose fronts its houses have: `FRONTS`. */
  front?:
    | "san-francisco"
    | "paris"
    | "london"
    | "tokyo"
    | "chicago"
    | "hong-kong"
    | "rome"
    | "sydney"
    | "vienna"
    | "karlsruhe"
    | "alps"
    | "venice"
    | "montblanc"
    | "costabrava"
    | "barcelona"
    | "como"
    | "cinqueterre"
    | "latium"
    | "jungfrau"
    | "matterhorn"
    | "riviera"
    | "loreley"
    | "cologne"
    | "amsterdam"
    | "iledefrance"
    | "etretat"
    | "montsaintmichel";
  /** All lines on the streets are white. */
  white?: boolean;
  /** One drives on the left. */
  left?: boolean;
  /** Raised roads get no posts here, somebody races below: x, z and radius in metres from the city's origin, close to each other. */
  free?: readonly (readonly [number, number, number])[];
  /** A way over the ground with pavement under it where the map has water or no street: as `free`, in the order of driving. */
  dry?: readonly (readonly [number, number, number])[];
}
/** In a town whatever has a mark is drawn by a model. */
export const MARKED: ReadonlySet<number> = new Set(Array.from({ length: 255 }, (_, i) => i + 1));
/** Where a tile lies that is not one of New York's: x and z of its corner, metres a side (a power of two from 128 to 1024). */
export interface Place {
  origin: readonly [number, number];
  size: number;
}
/** Of a wall that looks at a street: never blank, whatever low house leans on it. Not drawn, so no bit of `CityWall`. */
export const OPEN = 32;

export interface Tile {
  /** Tallest first. Decimetres; `top` and `base` above `ground`, which is above the sea. */
  buildings: Rings & {
    top: Uint16Array;
    base: Uint16Array;
    ground: Int16Array;
    kind: Uint8Array;
    roof: Uint8Array;
    roofHeight: Uint16Array;
    /** Not 0: `id` in landmarks.json. Those in `MODELLED` have a model of their own and are left out of the picture. */
    mark: Uint8Array;
    /** RGB565 in sRGB, 0 unknown. */
    colour: Uint16Array;
    roofColour: Uint16Array;
    /** `Stuff`. */
    material: Uint8Array;
    /** Bearing down the roof's slope: 0 unknown, else 1 + degrees * 254 / 360. */
    roofTurn: Uint8Array;
    /** 0 unknown. */
    floors: Uint8Array;
    /** Only of towns that are made up, not of New York. What tells them apart, else by place in the list. */
    seed?: Uint16Array;
    /** Per point: `CityWall` bits of the wall that begins there, and `OPEN`. */
    edges?: Uint8Array;
    /** Per building, 1: it hangs on the wall of another, which stays open under it. */
    hangs?: Uint8Array;
    /** Per building: where a pitched roof ends when it reaches out over the walls; as many points as you like. */
    eaves?: readonly (readonly number[] | null)[];
  };
  /** Things that stand in gardens and hang on walls, beside those that `furnish` puts on roofs. */
  things?: readonly Thing[];
  /** Small roads first. `width` in quarter metres; `level` above 0 runs on a bridge. */
  roads: {
    sizes: Uint16Array;
    points: Int16Array;
    kind: Uint8Array;
    level: Uint8Array;
    width: Uint8Array;
    /** 0 both ways, 1 one way along the points, 2 one way against them. */
    way: Uint8Array;
    /** Per point: decimetres above the sea on bridges, viaducts and their ramps; 0 on the ground. */
    height: Int16Array;
    /** Not 0: on the bridge with this `id` in landmarks.json. If it is in `MODELLED` the model draws the road too. */
    bridge: Uint8Array;
    /** What tells them apart, else by place in the list: tiles that share a road must agree. */
    seed?: Uint16Array;
    /** One per road, see `Extra`. Only where the game wants streets as Europe marks them. */
    extra?: Uint32Array;
  };
  /** In the order they are painted. */
  areas: Rings & { kind: Uint8Array };
  /** x and z of each. */
  trees: Int16Array;
}

export interface Land {
  /** 1025 a side, every 40 m, metres. */
  heights: Float32Array<ArrayBuffer>;
  /** 2049 a side, every 20 m, see `Area`. */
  cover: Uint8Array<ArrayBuffer>;
}
export const LAND_SIDE = 1025;
export const COVER_SIDE = 2049;

/** x and z of a tile's corner. */
export const cornerOf = (column: number, row: number): [number, number] => [
  column * TILE - HALF,
  row * TILE - HALF,
];

function words(bytes: Uint8Array): Uint16Array {
  const n = bytes.length >> 1;
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) out[i] = bytes[i]! | (bytes[n + i]! << 8);
  return out;
}

/** Undoes the differences, ring by ring, and interleaves x and z. */
function follow(bytes: Uint8Array, sizes: Uint16Array): Int16Array {
  const d = words(bytes);
  const n = d.length >> 1;
  const out = new Int16Array(d.length);
  for (let axis = 0; axis < 2; axis++) {
    let first = 0;
    let at = 0;
    for (const size of sizes) {
      let v = first;
      for (let k = 0; k < size; k++, at++) {
        v = ((v + d[axis * n + at]!) << 16) >> 16;
        if (k === 0) first = v;
        out[at * 2 + axis] = v;
      }
    }
  }
  return out;
}

/** `bytes` unpacked. Throws when they are no tile. */
export function readTile(bytes: Uint8Array<ArrayBuffer>): Tile {
  const head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < HEAD || head.getUint32(0, true) !== MAGIC) throw new Error("not a tile");
  let at = HEAD;
  let next = 0;
  const section = (): Uint8Array => {
    const size = head.getUint32(4 + 4 * next++, true);
    if (at + size > bytes.length) throw new Error("the tile is cut off");
    return bytes.subarray(at, (at += size));
  };
  const rings = (): Rings => {
    const count = words(section());
    const sizes = words(section());
    return { rings: count, sizes, points: follow(section(), sizes) };
  };
  const buildings = {
    ...rings(),
    top: words(section()),
    base: words(section()),
    ground: new Int16Array(words(section()).buffer),
    kind: section(),
    roof: section(),
    roofHeight: words(section()),
  };
  const roadSizes = words(section());
  const roads = {
    sizes: roadSizes,
    points: follow(section(), roadSizes),
    kind: section(),
    level: section(),
    width: section(),
  };
  const areas = { ...rings(), kind: section() };
  const raw = words(section());
  const trees = new Int16Array(raw.length);
  const n = raw.length >> 1;
  for (let i = 0; i < n; i++) {
    trees[i * 2] = raw[i]!;
    trees[i * 2 + 1] = raw[n + i]!;
  }
  return {
    buildings: {
      ...buildings,
      mark: section(),
      colour: words(section()),
      roofColour: words(section()),
      material: section(),
      roofTurn: section(),
      floors: section(),
    },
    roads: {
      ...roads,
      way: section(),
      height: new Int16Array(words(section()).buffer),
      bridge: section(),
    },
    areas,
    trees,
  };
}

export function readLand(bytes: Uint8Array<ArrayBuffer>): Land {
  const count = LAND_SIDE * LAND_SIDE;
  if (bytes.length !== count * 2 + COVER_SIDE * COVER_SIDE) throw new Error("not the land");
  const heights = new Float32Array(count);
  for (let i = 0, h = 0; i < count; i++) {
    if (i % LAND_SIDE === 0) h = 0;
    h = ((h + (bytes[i]! | (bytes[count + i]! << 8))) << 16) >> 16;
    // Over 3276 m they wrap; no land lies as deep as those then seem to.
    heights[i] = (h < -1000 ? h + 65_536 : h) / 10;
  }
  return { heights, cover: bytes.slice(count * 2) };
}

/** A file of `data/`, unpacked. */
export async function unpack(
  source: Response | Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  if (source instanceof Response && !source.ok) throw new Error(`${source.url}: ${source.status}`);
  const body = source instanceof Response ? source.body! : new Blob([source]).stream();
  const stream = body.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
