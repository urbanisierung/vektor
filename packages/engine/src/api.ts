/** Everything the engine takes and gives. Metres, seconds, radians, linear colours; y is up. */

/**
 * Interleaved vertices: position xyz, normal xyz, uv. Counter-clockwise front faces. The arrays are the engine's from
 * `addMesh` on: do not change them.
 */
export interface MeshData {
  vertices: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  /** What `clustered` has worked out ahead, for these indices only. */
  clusters?: MeshClusters;
}
/** Plain data, so that a worker can send it. */
export interface MeshClusters {
  data: ArrayBuffer;
  min: [number, number, number];
  max: [number, number, number];
}
export const VERTEX_FLOATS = 8;

export type Rgb = readonly [number, number, number];

/** Colours are linear. Omitted fields take the defaults noted here. */
export interface Material {
  baseColor: Rgb;
  /** Default 0.8. */
  roughness?: number;
  /** Default 0. */
  metallic?: number;
  /** The texture's `albedo.a` is no height but how metallic it is, times `metallic`. Not with `cutout` or `windows`. */
  metalMap?: boolean;
  /** Clearcoat strength for car paint. Default 0. */
  clearcoat?: number;
  /** HDR, same unit as light colour. Default black. */
  emissive?: Rgb;
  /** `emissive` is multiplied by the base colour and its texture: screens, dials lit from behind. Opaque materials only. */
  lit?: boolean;
  /** `emissive` burns only as far as `Environment.lamps` says: signs, and with `lit` walls under floodlights. Opaque materials only. */
  atNight?: boolean;
  /**
   * Windows across and up in one repeat of the texture, both below 64: as `atNight`, and only where the texture's height (`albedo.a`)
   * says so: 1 pane, 0 wall. Some rooms are dark and some bright. At the mesh's UVs, so for materials with `tiling` 0.
   */
  windows?: readonly [number, number];
  /**
   * Cables, railings, lattices: drawn at least a pixel wide, or they would sparkle far away. Normals of the mesh point away from the line's
   * axis, uv is its radius in metres and, so that a row of lines gets no wall, how far apart those are that are as important (0: always
   * drawn). No texture.
   */
  lines?: boolean;
  /**
   * Layer in `setMaterialTextures`, -1 for none. Default -1. With a layer: base colour is
   * `baseColor * albedo.rgb`, roughness is `roughness * surface.b` (so use roughness 1 to get the
   * texture's own), `surface.a` darkens ambient light and environment reflections only, and
   * `albedo.a` is the height that decides where water stands.
   */
  layer?: number;
  /**
   * Texture repeats per metre, triplanar in object space, with the repetition broken up. 0 uses mesh
   * UVs. Default 0. Transforms written only once are static, and their pattern runs on across
   * neighbouring instances; written again, it sticks to the object.
   */
  tiling?: number;
  /** Layer in `setMaterialTextures` whose colour `emissive` is multiplied by. At the mesh's UVs: not with `tiling`. Opaque materials only. */
  glow?: number;
  /** How much rain changes it: 0 dry, 1 puddles. Scaled by `environment.wetness`. Default 0. */
  porosity?: number;
  /** Below 1 the batch draws in the transparent slot. Default 1. */
  opacity?: number;
  /**
   * Rock with snow on it, whose edge is drawn pixel by pixel: on ledges, in gullies, in fields. The value is how many metres one repeat
   * of the texture is high. `u` of the mesh is as ever, `v` says how snowy it is there: 0 at the edge, 1 all white, -1 bare. Needs smooth
   * normals, y up, and a `layer`; not with `tiling`, `picture` or `sway`.
   */
  snow?: number;
  /**
   * How far wind moves it, metres at 10 m above its origin; grows with the square of the height. Default 0.
   * Opaque materials only; with `translucency` the leaves tremble too.
   */
  sway?: number;
  /**
   * Light that comes through from behind, 0..1: leaves, linen. Default 0. Above 0 the mesh's normals are
   * not turned on back faces (crowns have normals that point out of them), and `floor(uv.x)`, 0..7, is how
   * much crown shade a card has. On a layer of a terrain: how much of it is plants, 0..1. Those have no sheen
   * against the light, it comes through them.
   */
  translucency?: number;
  /**
   * Where the texture's height (`albedo.a`) is not above this nothing is drawn, and both sides of what is
   * show. At the mesh's UVs, so for materials with `tiling` 0. Default 0. Opaque materials only.
   */
  cutout?: number;
  /**
   * Shown by mesh UV, v down, on an opaque batch of at most 4096 triangles. Lit: its colour takes the place
   * of `baseColor`, which shows where the picture is transparent and in reflections, except those of a `Mirror`. With `emissive`: the
   * glow is `emissive * picture`, as on a screen, and `baseColor` is the glass in front of it.
   */
  picture?: Picture;
  /** Made by `addFigures`: who it is. */
  figure?: number;
  /** With a lit `picture`, which cannot `sway`: how far its strokes stand out, bright ones the most. 1 is thick paint, below 16. Default 0. */
  relief?: number;
  /**
   * With a lit `picture`: its golden parts are leaf gold, laid in this many rows of square leaves over its height.
   * Default 0, none.
   */
  gilding?: number;
}

/**
 * An image on a surface: a note, a screen, a page. All pictures share 64 MiB on tier `high` (21 on `low`), 12.6
 * million texels. When they are used up, a new one is stored at half its size or less, with a warning.
 */
/** `picture` is shown instead of the material's own between u0, v0 and u1, v1 of its uv. */
export interface PictureDetail {
  readonly material: MaterialId;
  readonly picture: Picture;
  readonly window: readonly [u0: number, v0: number, u1: number, v1: number];
}

export interface Picture {
  readonly width: number;
  readonly height: number;
  /** Copies `source`, which has the size of the picture. Call it only when the image changed. */
  update(source: OffscreenCanvas | ImageBitmap): void;
  /** Gives the texels back. Its materials show no picture until `setPicture`. */
  destroy(): void;
}

/**
 * 2D array textures with full mip chains, one layer per surface. They stay the caller's: the engine
 * neither copies nor destroys them.
 */
export interface MaterialTextures {
  /** rgba8unorm-srgb: base colour, height in alpha. */
  albedo: GPUTexture;
  /** rgba8unorm: tangent normal xy (+x towards +u, +y towards +v), roughness, occlusion. */
  surface: GPUTexture;
}

/**
 * A point the scene is captured from, for reflections that miss the screen. The picture is projected
 * onto the box min..max, so make it match the room. Overlapping boxes blend.
 */
export interface ReflectionProbe {
  position: Rgb;
  min: Rgb;
  max: Rgb;
}
export const MAX_PROBES = 8;

export type MeshId = number & { readonly __id: "mesh" };
export type MaterialId = number & { readonly __id: "material" };

/**
 * A GPU array of column-major matrices, rewritten as a whole. All-zero matrices draw nothing.
 *
 * For things within a few metres of the camera and kilometres from the origin, such as a cockpit: elements 3, 7 and
 * 11 may hold the same place as 12 to 14, but measured from `Camera.position`, worked out in doubles. The main view then uses
 * those, and nothing trembles. Write them anew every frame, or leave them 0.
 */
export interface Transforms {
  readonly buffer: GPUBuffer;
  write(matrices: Float32Array<ArrayBuffer>): void;
}

export interface BatchDesc {
  mesh: MeshId;
  material: MaterialId;
  transforms: Transforms;
  /** Which matrices to draw, one instance each. */
  instances: Uint32Array<ArrayBuffer>;
  /** Default true. */
  castsShadow?: boolean;
  /** Index in `setRooms`: drawn only while that room can be seen. Default: always drawn. */
  room?: number;
  /**
   * An instance is drawn while its origin is this far from the camera, metres. For levels of detail: the
   * `far` of one is the `near` of the next, and they fade into each other. Default: 0 and no end. Measured from the main camera for every view; what
   * covers less than a pixel there is left out of it.
   */
  near?: number;
  far?: number;
}

/** Far copies of a mesh as pictures that take light, for trees. On tier `phone` add them before the first frame. */
export interface ImpostorDesc {
  /** Photographed together, from around and from up to 75 degrees above. */
  parts: readonly { mesh: MeshId; material: MaterialId }[];
  transforms: Transforms;
  instances: Uint32Array<ArrayBuffer>;
  /** Metres from the camera where they fade in: the `far` of the last level of the meshes. */
  near: number;
  /** Default true. */
  castsShadow?: boolean;
  /** As `Material.translucency`, for the whole picture. Default: that of the parts' leaves. */
  translucency?: number;
}

/** The ground of an open world: a square grid of heights. At most one. */
export interface Terrain {
  /** Samples per side, a power of two plus one. */
  side: number;
  /** Metres between samples. */
  spacing: number;
  /** x and z of the first sample. x grows with the index, then z. */
  min: readonly [number, number];
  /**
   * Metres, side * side. Each cell is two triangles, split from its first corner to its last. Near the
   * camera exactly these are drawn, so that feet stand on them.
   */
  heights: Float32Array<ArrayBuffer>;
  /** What the ground is made of, side * side indices into `layers`. Neighbours blend into each other. */
  cover: Uint8Array<ArrayBuffer>;
  /** At most 16. With `layer` and `tiling`, as triplanar textures. */
  layers: readonly MaterialId[];
  /**
   * A city: the ground is painted from `addStreetTile`, `layers` are not seen, and water shows where the tiles have it.
   * The world is a square centred on the origin: `min` is -half on both axes, half = (side - 1) * spacing / 2 (else
   * `setTerrain` throws). `cover`: `Area` of packages/newyork, 2049 a side over that square (every half / 1024 metres),
   * for where no tile is. A `StreetTileDesc.size` is a power of two from 128 to 1024, its `origin` a multiple of it from
   * -half. To change a square, add its new tile and remove the old one: what lies under it is painted again.
   * A half of 20480 is New York: elsewhere gardens and tiled roofs are everywhere, not only far from Manhattan.
   * `gardens` has them everywhere in a world of that size, too.
   * `peaks`: bare rock where it is steep, thin brown grass over the last trees, snow over its line. Metres above 0.
   * `rock` colours its pale limestone, a factor each for red, green and blue.
   */
  streets?: {
    cover: Uint8Array<ArrayBuffer>;
    natural?: NaturalLand;
    gardens?: boolean;
    peaks?: { snow: number; trees: number; rock?: readonly [number, number, number] };
  };
  /** Worked land, at most 240: a value of `cover` from 16 on is `fields[value - 16]`. Not with `streets`. */
  fields?: readonly LandField[];
  /**
   * The baked look of the ground (slope, colour, borders of the cover) has every second sample only, a quarter of the
   * memory: 21 MB less at a side of 1025. The shape stays as it is. Not with `streets`, and `addWater` soaks no shore.
   */
  halved?: boolean;
  /** Generated land and sea bed around it, out to the horizon. Default none: sky. */
  beyond?: Beyond;
}

/** What was done to a field, and what one sees of it. */
export const FieldWork = {
  /** Mown in swaths that lie to and fro. */
  swaths: 0,
  /** The ruts of a tractor through corn. */
  ruts: 1,
  /** Hay raked together. */
  hay: 2,
  /** Furrows, or plants in rows. */
  furrows: 3,
} as const;
export interface LandField {
  /** Index into `Terrain.layers`. What grows there is that of the layer (`GrassDesc.kinds`). */
  layer: number;
  /** Times the layer's colour. Default 1. */
  tint?: Rgb;
  rows?: {
    work: keyof typeof FieldWork;
    /** Radians from x towards z. */
    direction: number;
    /** Metres between them. */
    apart: number;
    /** 0..1 */
    strength: number;
  };
}

/**
 * Land that is no town where no tile lies (outdoor/streets_natural.wgsl): meadows, fields, woods, rock, shores and water that gets deep
 * slowly, painted by `Terrain.streets.cover`, slope and height. The water lies at 0: where `beds` is below. Tiles are to be `bare`.
 */
export interface NaturalLand {
  /** Metres, as `Terrain.heights`, but going on under the water; those must lie a little above 0 everywhere, best by 0.05. */
  beds: Float32Array<ArrayBuffer>;
  /** How rivers flow: `side` x `side` places over the terrain, two numbers each, along x and z, in `unit` metres per second. */
  flow?: { side: number; unit: number; data: Int8Array<ArrayBuffer> };
}

export interface Beyond {
  /** Metres from the terrain's centre to the horizon. */
  reach: number;
  /**
   * Typical height of the summits, metres above the sea, by compass bearing: evenly spaced clockwise from
   * north (-z), with east +x. At least one; interpolated around the circle.
   */
  peaks: readonly number[];
  /** Indices into `Terrain.layers`: gentle ground, steep rock, snow, forest. */
  layers: { low: number; steep: number; high: number; wood: number };
  /** Height of the snow line. */
  snow: number;
  /** A real country instead: `peaks` then only say how high it gets. */
  map?: BeyondMap;
}

/**
 * Heights and cover around the terrain, `rows` rows of `columns` places: columns by bearing, clockwise from north, rows outwards. Where each
 * place lies: `map_point` in outdoor/beyond.wgsl.
 */
export interface BeyondMap {
  /** 2048. */
  columns: number;
  /** 512. */
  rows: number;
  /** Metres, in the terrain's own zero. */
  heights: Float32Array<ArrayBuffer>;
  /** Four a place, 0..255: wood, fields, town, bare rock. The rest is meadow. */
  cover: Uint8Array<ArrayBuffer>;
}

/** One surface of water. It is clipped by whatever stands in it. */
export interface WaterDesc {
  /** World space, facing out of the water. uv: which way it flows, metres per second along x and z. */
  mesh: MeshData;
  /** `fall`: comes down a cliff; foam and spray instead of waves. */
  kind: "still" | "river" | "sea" | "fall";
  /** Linear: what a metre of it lets through. Default a clear mountain lake. */
  clarity?: Rgb;
}
export interface Water {
  visible: boolean;
  /** 0 runs, 1 stands like glass, with frost on it. */
  held: number;
}

/** What grows on the ground around the camera, placed on the GPU. */
export interface GrassDesc {
  /** Per sample of the terrain: how dense, 0..255. */
  density: Uint8Array<ArrayBuffer>;
  /** Per sample too: how tall, 255 for the kind's own height, which is the default. */
  height?: Uint8Array<ArrayBuffer>;
  /** Per index of `Terrain.layers`; null: nothing grows there. */
  kinds: readonly (GrassKind | null)[];
}
export interface GrassKind {
  /** Metres. */
  height: number;
  /** Linear colour of the tips. */
  color: Rgb;
  /** Coloured heads on some stalks, in patches. */
  flowers?: Rgb;
  /** 0..1: share of straw-coloured stalks, with seed heads. */
  dry?: number;
  /** Frosted: it never moves, and its edges are white-blue. */
  still?: boolean;
  /** Metres: tall stiff reeds of this height in water up to 0.8 m and right beside it. */
  reeds?: number;
}

/**
 * A piece of a city, some 1 km a side, ready for the GPU. Places are eighths of a metre from the block's corner
 * as i16 pairs, x | z << 16; heights are decimetres above the sea as i16.
 */
export interface CityBlockDesc {
  /** x and z. */
  origin: readonly [number, number];
  /** Of everything in it. */
  min: Rgb;
  max: Rgb;
  /**
   * Buildings, walls and roofs one after the other, as `pieces` say.
   * Building, `CITY_BUILDING` words, at most 65536 in a block: bottom | top << 16; kind | 0x80 when it stands on the
   * ground, 4 m under which it begins | shape of the roof << 8, 0 flat | seed << 16; colour of the front | of the
   * roof << 16, both RGB565, 0 unknown; height of the roof in decimetres, 0 when flat (10 bits) | way down its slope,
   * of a flat one the way its longest side faces << 10 (8 bits, 0 unknown or 1 + degrees * 254 / 360) |
   * material << 18 | floors << 24, 0 when unknown.
   * What stands on roofs are buildings too, of the kinds `CityThing`. Their colour word holds the middle, a pair as
   * the corners are.
   * Wall, `CITY_WALL` words: from; to; building | half metres along the outline << 16 (11 bits) | `CityWall` << 27.
   * Seen from above with north (-z) up, outlines run clockwise in x and z and courtyards the other way round. Walls
   * end where the roof begins: at the building's top less the height of its roof.
   * Roof triangle, `CITY_ROOF` words: three corners; building | how high each corner lies in the roof << 16, 21 and
   * 26, 5 bits each from 0 at its foot to 31 at the building's top (any for a flat one). The normal is
   * cross(second - first, third - first), so it points out. What a wall lacks up to a sloping roof is such a triangle
   * too, standing upright.
   */
  data: Uint32Array<ArrayBuffer>;
  pieces: readonly CityPiece[];
}
export const CITY_BUILDING = 4;
export const CITY_WALL = 3;
export const CITY_ROOF = 4;
/** What a piece holds at most. */
export const CITY_PIECE_WALLS = 64;
export const CITY_PIECE_ROOFS = 128;
export const CITY_PIECE_PARAPETS = 32;
/** Bits of a wall. */
export const CityWall = {
  /** Touches a lower or equal neighbour: no windows. */
  party: 1,
  /** Faces a street with shops. */
  shops: 2,
  /** Ends half way up its roof, where a shape far away has a flat lid instead of a small pitched roof. */
  half: 4,
  /** With the door, of the kinds from 64 on. */
  front: 8,
} as const;
/** The distances of all pieces are multiplied by this. */
export const CITY_REACH: Readonly<Record<Tier, number>> = {
  phone: 0.5,
  low: 0.6,
  medium: 0.8,
  high: 1,
  ultra: 1,
};
/** Kinds after those of the map (0 to 8), without windows. */
export const CityThing = {
  /** Where stairs and lifts come out, machine rooms. */
  bulkhead: 9,
  /** A water tank of wood. */
  tank: 10,
  /** Air conditioning, fans. */
  unit: 11,
  duct: 12,
  skylight: 13,
  chimney: 14,
  /** Legs under tanks and units. */
  iron: 15,
  planter: 16,
  /** A slab with the mark of a landing place on top. */
  helipad: 17,
  // Of made up towns. Their seed is their colour, RGB565.
  hedge: 18,
  /** With holes, like `railing` and `steel`: see `CityPiece.cut`. */
  fence: 19,
  /** Plastered or of brick, around gardens and yards. */
  wall: 20,
  /** Boards: sheds, porches, decks. */
  wood: 21,
  /** A window in a roof: its first wall is the front. */
  dormer: 22,
  /** Slabs and whatever is smooth and painted. */
  plain: 23,
  railing: 24,
  /** Cloth. */
  awning: 25,
  /** Letters on it, lit at night. */
  sign: 26,
  /** Tall and round, of brick. */
  stack: 27,
  /** Round, of sheets of metal. */
  silo: 28,
  solar: 29,
  container: 30,
  /** Bars of cranes and masts. */
  steel: 31,
  /** Poles, planks and nets around a building site. */
  scaffold: 32,
  /** Raw, with holes for doors. */
  concrete: 33,
  /** Of panes: conservatories, roofs over platforms. */
  glass: 34,
  /** Low planting: beds, roof gardens. */
  bed: 35,
  /** A heap: earth, sand, coal. */
  heap: 36,
  /** Bays and turrets: the front of the house goes on around them, `colour` is that of the wall. */
  bay: 37,
} as const;
/** Up to 64 walls or 128 triangles of a roof that lie together and are seen from the same distances. */
export interface CityPiece {
  /** Parapets are the walls of flat roofs once more, 32 at most: their inner side and their top. */
  kind: "walls" | "roofs" | "parapets";
  /** Walls that reach up over flat roofs as a parapet. */
  raised?: boolean;
  /** Walls with holes: fences, railings. They throw no shadow. */
  cut?: boolean;
  /** The first wall or triangle, the block's buildings: words into `data`. */
  first: number;
  count: number;
  buildings: number;
  /** min xyz, max xyz in metres, in the world. */
  box: readonly [number, number, number, number, number, number];
  /**
   * Metres from the camera between which it is seen; both ends blend over the last tenth before `from` and `to`.
   * Where one piece ends another one of the same buildings with fewer walls begins.
   */
  from: number;
  to: number;
}
export interface CityBlock {
  visible: boolean;
  /** Whether it is on the GPU: large ones take a few frames. Until then an older one can stand in for it. */
  readonly ready: boolean;
  remove(): void;
}

/** Cells a side of a street tile's `roadCells` and `wallCells`. */
export const STREET_CELLS = 8;
/** Samples a side of its `tops`. */
export const STREET_TOPS = 64;
/** Samples a side of its `roofs`. */
export const STREET_ROOFS = 128;
/**
 * What lies on the ground of one square of a city. It is painted into maps around the camera (outdoor/streets.ts).
 * Places are eighths of a metre from `origin` as i16 pairs, x | z << 16. Pieces sorted into cells: cell (i, j) holds
 * those from `cells[j * STREET_CELLS + i]` up to the next number; a piece lies in the cell of its middle and is at most
 * 64 m long.
 */
export interface StreetTileDesc {
  /** x and z. */
  origin: readonly [number, number];
  /** Metres a side. */
  size: number;
  /** The land's own cover stays between the shapes. Default false: a town's yards and asphalt lie there. */
  bare?: boolean;
  /** Triangles in the order they are painted, 4 words: three corners, `Area` | seed << 8. */
  areas: Uint32Array<ArrayBuffer>;
  /** The triangles of water in `areas`: the first, and the first after them. */
  water: readonly [number, number];
  /**
   * Straight pieces, 6 words: from, to; metres / 8 from the start of its stretch to `from` | length of the stretch << 16;
   * width in quarter metres | kind << 8 | setback at the start << 16 | at the end << 24 (quarter metres, half the
   * width of what crosses there, 0: no junction); seed | `StreetFlag` << 16; 0, or with `StreetFlag.europe` the game's kind of road + 1 and what waits at the ends
   * (`Extra` of packages/newyork). A stretch runs from junction to junction.
   * First the paths (footways, pedestrian streets, tracks of railways), then everything for cars and aircraft.
   */
  roads: Uint32Array<ArrayBuffer>;
  /** Number of pieces in `roads` that are paths. */
  paths: number;
  /** STREET_CELLS squared + 1 numbers for the paths, then as many for the rest, both counted from the start of `roads`. */
  roadCells: Uint32Array<ArrayBuffer>;
  /** Sports fields and car parks, 5 words: middle; half length | half width << 16 (1/8 m); direction of the length x | z << 16 (i16 / 32767); `Field` | seed << 16; 0. */
  fields: Uint32Array<ArrayBuffer>;
  /** Feet of the buildings, 3 words: from, to, height in decimetres | kind of building << 16. */
  walls: Uint32Array<ArrayBuffer>;
  wallCells: Uint32Array<ArrayBuffer>;
  /** Edges between land and water, 3 words: from, to, `Area` of the land beside it. Water is on the right on the way. */
  shores: Uint32Array<ArrayBuffer>;
  /** Roads and railways on bridges, 6 words as `roads`; the last one is the height over the sea in decimetres, i16 from | to << 16, 0: on the ground. */
  decks: Uint32Array<ArrayBuffer>;
  /**
   * Streets whose pavements are really higher than they are, seen from near by: 6 words as `roads`, `StreetFlag.raised` set; the last one
   * is the game's kind of road as there, 256: the pavement rises from the street where the piece starts, 512: it goes down where it ends.
   */
  kerbs?: Uint32Array<ArrayBuffer>;
  /** Mean height of the roofs over the sea, 2 metres a step, STREET_TOPS squared, rows along x. */
  tops: Uint8Array<ArrayBuffer>;
  /** Share of the ground under roofs, 0..15, eight to a word from its lowest bits, STREET_ROOFS squared, rows along x. */
  roofs: Uint32Array<ArrayBuffer>;
}
/**
 * `white`: every line is white, as outside America. `left`: one drives on the left. Both not with `europe`.
 * `hangs`: a bridge without the engine's posts, the game draws what carries it; under 3.5 m over the ground without parapets, too.
 */
export const StreetFlag = {
  oneWay: 1,
  pavement: 2,
  manhattan: 4,
  europe: 8,
  raised: 16,
  white: 32,
  left: 64,
  hangs: 128,
} as const;
export const Field = { tennis: 1, basketball: 2, football: 3, baseball: 4, parking: 5 } as const;
export interface StreetTile {
  remove(): void;
}

/**
 * Glass near the camera with rain on it, or the blur of turning blades. For what `opacity` cannot show; a handful.
 * Drawn after all other glass, in the order they were added.
 */
export interface PaneDesc {
  /**
   * `glass`: uv in metres on the pane, v the way the airstream drives the drops; normals point outside.
   * `blades`: a disc or a flat cone; u from 0 at the hub to 1 at the tip, v once around, growing the way they turn.
   */
  kind: "glass" | "blades";
  mesh: MeshData;
}
export interface Pane {
  visible: boolean;
  /** As one of `Transforms`, places from the camera included. */
  readonly matrix: Float32Array<ArrayBuffer>;
  /** See `PaneLook`. */
  readonly look: Float32Array<ArrayBuffer>;
  remove(): void;
}
export const MAX_PANES = 16;
/** Offsets into `Pane.look`. Written like the matrix whenever one likes; starts all 0. */
export const PaneLook = {
  /** Linear colour of the glass, or of the blades. */
  color: 0,
  /** Glass: how much it swallows, 0..1. Blades: how dark at most, 0..1, default 0 draws nothing. */
  opacity: 3,
  /** Glass: water on it, 0..1. */
  wet: 4,
  /** Glass: speed of the air along it, metres per second. Blades: turns per second. */
  speed: 5,
  /** Glass: scratches and dust, 0..1. Blades: width of a blade at the tip, in radians of the circle. */
  worn: 6,
  /** Glass: 1 when seen from within. Blades: how many. */
  inside: 7,
  /**
   * Glass from within: what the pane mirrors: a level panel top in the mesh's own space, its height and the two ends of it
   * along z, and the light that instruments throw up at night. Blades: angle in radians, twist at the root, twist at the tip in radians, 0.
   */
  mirrored: 8,
  /** Glass: how far the drops have crept, metres: the sum of speed and time as one likes it, and then 1 for the visor of a helmet, whose mesh lies
   * around the eye: few small drops with bright rims, a middle that speed blows free, hardly any low down. Blades: colour of the tips' band and its share of the radius. */
  crept: 12,
} as const;

/**
 * Things that move, or merely stand, by the hundred thousand: traffic, trees, boats, birds. The GPU places them from
 * records and the clock, so the page does nothing per thing and per frame (outdoor/crowd.wgsl).
 */
export interface CrowdDesc {
  shapes: readonly CrowdShape[];
  things: readonly CrowdThing[];
  /** What moves along lines. At most 256 things and lanes. */
  lanes: readonly CrowdLane[];
  /** Whoever slows down in a lane shows red lamps, by day too. Default false. */
  brakes?: boolean;
}
export interface CrowdShape {
  /**
   * `CROWD_VERTEX_FLOATS` per vertex: position xyz (x forward, y up, z right), normal xyz, then as u32 bits the
   * colour (r | g << 8 | b << 16 | share of the thing's tint << 24, sRGB) and the look (roughness | metallic << 8 |
   * glow at night << 16 | limb << 24 | height << 27). Limbs, 1 and 2 legs, 3 and 4 arms, swing while the thing moves;
   * `height` is how tall the walker is in units of 1/16 of 1.78 m. Metallic 1, 2 and 3 stand for skin, hair and
   * trousers: each thing gets tones of its own for them.
   */
  vertices: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  /** Most of them drawn at once. */
  capacity: number;
  castsShadow?: boolean;
  /**
   * `lamp`: x and y are corners, -1..1, of a glow that faces the camera and is never smaller than a pixel.
   * `leaf`: two sided, light comes through, with holes. `foam`: white water, thinning towards -x. Default `solid`.
   */
  form?: "solid" | "lamp" | "leaf" | "foam";
}
export interface CrowdThing {
  /** Up to three levels of detail, each to its distance in metres; nothing beyond the last. */
  levels: readonly { shape: number; to: number }[];
  /** A `lamp` shape shown at night to its distance: white from ahead, red from behind. */
  lamp?: { shape: number; to: number };
  /** One is picked per thing, sRGB. */
  tints: readonly Rgb[];
}
export interface CrowdLane {
  /** Metres a second. */
  speed: number;
  /** Metres between places, and the share of places taken. */
  gap: number;
  density: number;
  /** 0..1: how nearly they come to a stand every `CROWD_BLOCK` metres, at lights. */
  stop: number;
  /** `share`s add up to 1; at most 4. */
  things: readonly { thing: number; share: number }[];
  /** As many in a row are coupled, like a train: `density` is then the share of rows taken. Default 0. */
  row?: number;
}
/**
 * Floats per record: from xyz, s, to xyz, meta. `meta` (u32 bits) is place | id << 16 | motion << 24.
 * Motion 0, a lane (`id`) from `from` to `to`: `s` is the distance along its road at `from`, and there is one record
 * per `place`, 0 up to `ceil((length + stop * CROWD_BLOCK / PI) / gap)`. Motion 1, a thing (`id`) that stands at
 * `from`: `s` is a seed 0..1, `to` is heading (radians from +x towards +z), size, metres
 * moved since the last frame, for things whose records are written anew each frame. Motion 2, a thing that
 * circles `from`: `s` is where on the circle, 0..1, `to` is radius, metres a second, height of its swoops.
 */
export const CROWD_RECORD_FLOATS = 8;
export const CROWD_VERTEX_FLOATS = 8;
export const CROWD_BLOCK = 90;
export const CROWD_KEEP = 48;
export interface Crowd {
  /** Records of one part of the world; `min` and `max` hold all that they can reach. */
  add(records: Float32Array<ArrayBuffer>, min: Rgb, max: Rgb): CrowdPatch;
  /** 0 day, 1 night: lamps and windows. Set as you like. */
  night: number;
  /** Seconds that lanes and circles go by, set each frame; null, as at first: the engine's own time. */
  clock: number | null;
  /**
   * Circles that lanes leave free, for things with a place of their own: x, z, radius, unused for each, at most
   * `CROWD_KEEP`. Read each frame up to `count`.
   */
  keep(places: Float32Array<ArrayBuffer>, count: number): void;
  /** New tints for a thing, at most 8: leaves through the year. Not per frame. */
  tint(thing: number, tints: readonly Rgb[]): void;
}
export interface CrowdPatch {
  visible: boolean;
  /** Other records in place of these, at most as many as there were first; `count` of them count. May be called each frame. */
  write(records: Float32Array<ArrayBuffer>, count: number): void;
  remove(): void;
}

/**
 * The crowd of a stadium: up to some 65,000 people, each on a place of its own. The GPU decides from few numbers about the
 * whole crowd what each of them does (outdoor/fans_act.wgsl), the page does nothing per person.
 */
export interface FansDesc {
  /**
   * `FAN_SEAT_WORDS` per place: where the feet are, x, y, z as float bits, then
   * yaw in 1/1024 turns | stand << 10 (4 bits) | camp << 14 (0 home, 1 away, 2 mixed) | flags << 16 (`FanSeat`, 8 bits) | extra << 24.
   * Yaw 0 looks along -Z, positive turns left. `extra`: which colour of `cards` a fan holds up, 0 none; of somebody beside the pitch
   * the pose, see `FanSeat.staff`.
   */
  seats: Uint32Array<ArrayBuffer>;
  /** `FAN_TYPES` people from close by, then the same ones with few triangles. */
  bodies: readonly FanMesh[];
  /** `FAN_POSE_FLOATS` each, the first `FAN_PICTURED` are photographed for far away. See `Pose` in outdoor/fans_body.wgsl. */
  poses: Float32Array<ArrayBuffer>;
  /** How far away bodies keep their full detail, against what fits some 800 triangles; 1. Heavier bodies want less. */
  near?: number;
}
export const FAN_SEAT_WORDS = 4;
export const FAN_TYPES = 4;
export const FAN_POSE_FLOATS = 20;
export const FAN_PICTURED = 12;
/** Position f32x3; normal i8x3, how open to the light i8; two bones, share of the second, `FanPart`, u8 each. */
export const FAN_VERTEX_BYTES = 20;
export interface FanMesh {
  vertices: Uint8Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}
/** What a vertex belongs to. */
export const FanPart = {
  skin: 0,
  hair: 1,
  top: 2,
  legs: 3,
  /** Skin under short sleeves, else as `top`. */
  fore: 4,
  shoes: 5,
  hat: 6,
  /** Only on those who wear one. */
  scarf: 7,
  /** Between the hands: x along it, y up it, 0..1. */
  held: 8,
  phone: 9,
  camera: 10,
} as const;
/** Bits of a place's flags. */
export const FanSeat = {
  /** Everybody stands. */
  terrace: 1,
  front: 2,
  open: 4,
  empty: 8,
  /** Works beside the pitch: is always there in the pose `extra & 31`; `extra >> 5` is the outfit: 0 yellow vest, 1 club's jacket, 2 dark coat, 3 orange bib, 4 grey vest. */
  staff: 16,
  /** Waves a flag. */
  flag: 32,
} as const;
export interface Fans {
  /** Offsets in `FanState`. Write it every frame. */
  readonly state: Float32Array<ArrayBuffer>;
  visible: boolean;
}
export const FanState = {
  /** Per camp (home, away). */
  tension: 0,
  joy: 2,
  /** Per camp of 8: what they do (0 nothing, 1 clap, 2 jump, 3 scarves, 4 arms), beat, share, claps (16 bits, one per half beat), stand, beats a second, -, -. */
  chants: 4,
  /** Kind (0 none, 1 goal, 2 near miss, 3 save, 4 foul, 5 start, 6 end), glad camp (2 both), seconds ago, strength; x, z of it. */
  stir: 20,
  /** x and z of what they look at. */
  ball: 26,
  /** Crest in turns from +x towards +z, strength. */
  wave: 28,
  /** 0..1: cards of the choreography held up. */
  show: 30,
  /** 0..1: how cold, how wet, phones held up as lights, places taken. */
  cold: 31,
  wet: 32,
  lights: 33,
  taken: 34,
  /** Per camp, the share that has gone. */
  gone: 35,
  /** sRGB, 3 each: shirt and second colour of home, then of away; then 4 colours of the cards. */
  colours: 37,
  /** Pattern of the shirts per camp: 0 plain, 1 stripes, 2 hoops, 3 halves, 4 sash, 5 sleeves, 6 pinstripes. */
  patterns: 61,
} as const;
export const FAN_STATE_FLOATS = 64;

/**
 * A net of cord: a sheet of `columns` by `rows` points whose square meshes are drawn exactly at any distance.
 * Two sided, lit by sun, sky and lamps.
 */
export interface NetDesc {
  columns: number;
  rows: number;
  /** Meshes across and up in each quad between four points. */
  cells: readonly [number, number];
  /** Diameter of the cord, metres. */
  cord: number;
  /** Of a mesh, metres. */
  size: number;
  color: Rgb;
  /** How far the middle gives, metres per metre a second of `Environment.wind`. Default 0. */
  sway?: number;
}
export interface Net {
  /** x, y, z per point, row by row. Written by the game. */
  readonly points: Float32Array<ArrayBuffer>;
  /** Set after writing `points`: they are uploaded and it is cleared. */
  changed: boolean;
  visible: boolean;
  remove(): void;
}
/** A football pitch at height 0 around the origin, x from goal to goal, z across: outdoor/turf.ts. At most one. */
export interface TurfDesc {
  /** Half length and half width between the lines, metres. The markings follow from them. */
  half: readonly [number, number];
  /** Half size of the natural grass, and of the artificial grass around it. */
  grass: readonly [number, number];
  around: readonly [number, number];
  /** Layer in `setMaterialTextures`: blades from above, one repeat covering `repeat` metres. */
  layer: number;
  repeat: number;
  /** Linear colour of the grass in the mean. */
  color: Rgb;
  mow: (typeof TurfMow)[keyof typeof TurfMow];
  /** Metres, of one stripe. */
  stripe: number;
  /** 0 a new pitch, 1 the end of a hard winter: before the goals, along the lines, sand where it was mended. */
  wear: number;
  /** 0..1, for the places of patches. */
  seed: number;
  /** Technical areas, dashed: min x, min z, max x, max z. At most 2. */
  areas?: readonly (readonly [number, number, number, number])[];
}
/** `across`: stripes from touchline to touchline. */
export const TurfMow = { across: 0, checks: 1, circles: 2, diagonal: 3 } as const;
/** What a mark does. `press`: bends the blades, they rise again. `tear`: soil shows. `sweep`: takes dew, rain or snow away. */
export const TurfMark = { press: 0, tear: 1, sweep: 2 } as const;
export const MAX_TURF_MARKS = 256;
export interface Turf {
  /** Water on the leaves, 0..1: about 0.35 for dew. Set as you like. */
  wet: number;
  /** Snow that lies, 0..1. The lines are cleared. */
  snow: number;
  /** A trace from one point to another, `radius` metres to each side. Never allocates; drops more than MAX_TURF_MARKS a frame. */
  mark(
    kind: (typeof TurfMark)[keyof typeof TurfMark],
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    radius: number,
    strength: number,
  ): void;
  /** Forgets all marks. */
  mend(): void;
}

/** The ground of a race track from wall to wall, painted along the road: outdoor/track.ts. At most one. */
export interface TrackDesc {
  /** Metres of one lap; the end of the road is its start. */
  length: number;
  /**
   * Rows across the road, evenly along it, from the start to the end (the same places as the start), a multiple of 24 and one more. Per
   * point: x, y, z, normal, metres right of the road's middle, metres along it. Columns run from left to right.
   */
  points: Float32Array<ArrayBuffer>;
  columns: number;
  /** The columns that run along the left and the right edge of the road. */
  edges: readonly [number, number];
  /**
   * Evenly along the road, two rows of four numbers: half width left and right, height of the kerb left and right; then of the ideal
   * line: metres right of the middle, m/s, how hard cars brake there 0..1, 1/m to the right.
   */
  facts: Float32Array<ArrayBuffer>;
  /**
   * What lies beyond the edges, rgba8: shares of asphalt, gravel, painted asphalt, concrete; the rest is grass. `width` texels along the
   * road; the upper half of the rows is the left side from the edge outwards to `reach` metres, the lower half the right one. Soften it over some
   * texels: the edge is drawn sharp where a share is a half.
   */
  cover: {
    width: number;
    height: number;
    reach: number;
    data: Uint8Array<ArrayBuffer>;
  };
  /** Across a kerb, and of the painted lines along the road, metres. */
  kerb: number;
  line: number;
  /** Layers in `setMaterialTextures`, and metres that one repeat covers: asphalt, gravel, grass, concrete. Only their relief is used. */
  layers: readonly [number, number, number, number];
  repeats: readonly [number, number, number, number];
  /** Linear colours in the mean. Kerbs and painted ground have two each. */
  grass: Rgb;
  gravel: Rgb;
  kerbs: readonly [Rgb, Rgb];
  paint: readonly [Rgb, Rgb];
  /** Places on the grid: metres from the finish line back to the first, to the next one, from the middle, side of the first (-1 left). */
  grid?: { first: number; step: number; d: number; side: number; places: number };
  seed: number;
}
export interface Track {
  /**
   * Evenly along the road, four bytes each: water beside the ideal line and on it (255: standing), rubber that this race has laid down, crumbs of
   * it beside the line. Set `changed` after writing.
   */
  readonly state: Uint8Array<ArrayBuffer>;
  changed: boolean;
  /** The ideal line as arrows on the road, 0..1, for a car at `s` metres with `speed` m/s: green, yellow, and red where it is too fast. */
  readonly guide: { on: number; s: number; speed: number };
}
/** Places of `Track.state`. */
export const TRACK_STATES = 256;

/** The look of up to `count` people, see outdoor/figures.wgsl. */
export interface FiguresDesc {
  /** WGSL with `fn paint_figure(in: Varying) -> Painted`. */
  paint: string;
  /** Of their own: `texel` and `slope` of surface.wgsl read them once `material.layer` is set. */
  textures: MaterialTextures;
  /** What is printed on them, `prints` in the shader. */
  prints: GPUTexture;
  count: number;
  /** vec4 per figure, `row(n)` in the shader. */
  rows: number;
}
export interface Figures {
  /** `rows` * 4 floats per figure. */
  readonly data: Float32Array<ArrayBuffer>;
  /** One per figure. */
  readonly materials: readonly MaterialId[];
  /** Sends `data`. */
  write(): void;
}

/** A mesh that bends with bones. */
export interface SkinDesc {
  mesh: MeshData;
  /** Four bones per vertex, and their weights, which add up to 255. */
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
  bones: number;
}
export type SkinId = number & { readonly __id: "skin" };
export interface Character {
  visible: boolean;
  /**
   * `bones` column-major matrices from the mesh's rest pose to the world. Written every frame; the engine keeps
   * the last ones for motion.
   */
  readonly matrices: Float32Array<ArrayBuffer>;
  /** Bend only every `rate`-th frame, for those far away. Default 1. */
  rate?: number;
}

/**
 * A polished horizontal floor that shows a mirror image of the scene, blurred by its roughness.
 * Glass and particles are not in the image. It takes the place of screen-space reflections within its bounds. Tier `low` leaves it to the probes.
 */
export interface Mirror {
  height: number;
  /** x and z. */
  min: readonly [number, number];
  max: readonly [number, number];
}

export interface Room {
  min: Rgb;
  max: Rgb;
}
export const MAX_ROOMS = 32;

/** An opening between two rooms, as a box around it. */
export interface Portal {
  rooms: readonly [number, number];
  min: Rgb;
  max: Rgb;
}

export interface Rooms {
  /**
   * One entry per portal: 1 lets the view and the light through, 0 is a closed door. Write 0 only once
   * the door is wholly shut. Starts all 1.
   */
  readonly open: Uint8Array;
}

/** Glowing lines through the air: laser sights, laser grids. Written every frame like `Lights`. */
export interface Beams {
  /**
   * Per beam: from xyz, radius, to xyz, veil, colour rgb (HDR), 0. Veil 1 is a ray of an aurora instead of a laser:
   * wide and soft, brightest near its start. Veil -1 is a line without the dot of light where it lands, for lines that join.
   */
  readonly data: Float32Array<ArrayBuffer>;
  count: number;
}
export const MAX_BEAMS = 256;
export const BEAM_FLOATS = 12;

/** Side of `OverlayField.values`. */
export const OVERLAY_FIELD = 256;
/**
 * Of a shape: a x, z; b x, z; c x, z; size, size; lowest and highest place it marks, metres; kind; style; fill and line, each
 * sRGB 0..1 and strength. What the kinds do with a, b, c and size stands in outdoor/overlay.wgsl.
 */
export const OVERLAY_FLOATS = 20;
export const OverlayKind = { disc: 0, plate: 1, way: 2, thread: 3, body: 4 } as const;
export const OverlayStyle = { plain: 0, stripes: 1, dashes: 2, arrows: 3 } as const;
/** Shapes over the finished picture, wherever ground and buildings are seen at their place. */
export interface OverlayLayer {
  readonly data: Float32Array<ArrayBuffer>;
  count: number;
  /** Comes and goes in 150 ms. */
  visible: boolean;
  /** After writing into `data`. */
  changed(): void;
}
/** A square of values laid over land and buildings, as colours of `ramp`, while the rest pales. One; `visible` starts false. */
export interface OverlayField {
  /** Row by row along x, from the least x and z. 0: nothing there, no colour. */
  readonly values: Uint8Array<ArrayBuffer>;
  /** For each value sRGB and how strongly it covers. */
  readonly ramp: Uint8Array<ArrayBuffer>;
  /** Least x and z, and metres a side. */
  readonly corner: [number, number];
  side: number;
  /** 0..1: how pale the picture becomes. */
  pale: number;
  visible: boolean;
  /** After writing into `values` or `ramp`. */
  changed(): void;
}

export interface Batch {
  visible: boolean;
}

export const LightKind = { point: 0, spot: 1, tube: 2 } as const;

export interface Light {
  /** Lights surfaces only, not the fog: for one that stands for light thrown back by its surroundings. */
  noAir?: boolean;
  kind: (typeof LightKind)[keyof typeof LightKind];
  position: Rgb;
  /** Spot: where it points. Tube: its axis. Unit length. */
  direction: Rgb;
  /** Linear colour times intensity. */
  color: Rgb;
  /** Metres; the light is zero beyond it. */
  range: number;
  /** Spot cone half angles in radians. */
  inner?: number;
  outer?: number;
  /** Tube half length in metres. */
  halfLength?: number;
  castsShadow?: boolean;
}

export const MAX_LIGHTS = 256;
export const LIGHT_FLOATS = 16;

/**
 * Lights as a flat array, read by the GPU as `Light` in common.wgsl. Game code writes moving lights
 * into `data` every frame without allocating; `setLight` is the convenient, allocating way.
 */
export interface Lights {
  readonly data: Float32Array<ArrayBuffer>;
  count: number;
}

export interface Camera {
  readonly position: Float32Array<ArrayBuffer>;
  readonly target: Float32Array<ArrayBuffer>;
  /** Where the head points: +y, also when left out, unless somebody walks on something round. Not parallel to the view. */
  readonly up?: Float32Array<ArrayBuffer>;
  /** Vertical, radians. */
  fov: number;
  near: number;
  /** Radians around the view axis. */
  roll: number;
}

/**
 * One distant light over everything, with shadows. Static batches with `castsShadow` set the reach of its
 * shadow maps: turn it off for a distant backdrop. Transparent batches tint the light. With a terrain the maps
 * lie around the camera, everything beyond them is shaded by the land's heights, and nothing is tinted.
 */
export interface Sun {
  /** Unit, from the ground towards the sun. */
  direction: [number, number, number];
  /** Linear colour times intensity, same unit as `Light.color` at one metre. Black: no sun, no cost. */
  color: [number, number, number];
  /** Something here moves at racing speed: the outer shadow maps keep up with it, at some cost. Default false. */
  racing?: boolean;
}

export interface Environment {
  sun: Sun;
  /**
   * Brightness of the procedural daylight sky, 0 for none. It is drawn where nothing else is, lights
   * what `ambient` would, and is reflected. Its colours follow `sun.direction`. It is the strength of the
   * sun above the atmosphere: natural is a little more than `sun.color`, such as 3.2 with [3, 2.8, 2.5].
   */
  sky: number;
  ambient: [number, number, number];
  fogColor: [number, number, number];
  /** Per metre. Default 0. */
  fogDensity: number;
  /** Times what the camera meters by itself. Default 1. */
  exposure: number;
  /** 0..1: how wet things are, by their `porosity`. Default 0. */
  wetness: number;
  /** 0..1, falling rain. Default 0. */
  rain: number;
  /**
   * 0 day, 1 night: stars and a moon. `sun` is then the moon, and `sky` is the brightness of its sky.
   * Default 0.
   */
  night: number;
  /** 0 by day, 1 when lamps burn: for `Material.atNight` and `windows`. Default 0. */
  lamps: number;
  /** How much of the sky clouds cover, 0..1. With a terrain they darken the land. Default 0.35. */
  clouds: number;
  /** How far the clouds have moved, x and z in metres. Every change bakes the sky anew: let them stand. */
  drift: [number, number];
  /**
   * With a terrain: mist of `density` per metre up to `height`, thinning over `depth` metres above it. It adds to
   * `fogDensity`, which is then the haze of the whole land and thins over 300 m. Default none.
   */
  mist: { density: number; height: number; depth: number };
  /** Where the wind blows to, x and z, metres per second. */
  wind: [number, number];
  /**
   * The air of a flight over a city, with a terrain only: shade over kilometres, clouds in space, haze that reaches
   * high. Set it before the first frame and keep the object. Default null: everything above holds as it stands.
   */
  air: Air | null;
}

/** See `Environment.air`. In shaders: `day.lying`, and `day.air_on` > 0 where there is one. */
export interface Air {
  /** Metres over which `fogDensity` thins to a third, upwards. */
  hazeDepth: number;
  /**
   * Low clouds between two heights in metres, and how much of the sky they cover, 0..1. They take the place of
   * `Environment.clouds`, which then stands for thin ones far above. `Environment.drift` moves them too.
   */
  cover: number;
  base: number;
  top: number;
  /** Fog on the water and the low ground, 0..1, and the height in metres it lies up to. */
  fog: number;
  fogTop: number;
  /** 0..1, falling snow; and snow that lies on level ground and roofs. */
  snow: number;
  lying: number;
  /** 0..1: light of the city on the haze, the clouds and the night sky. */
  glow: number;
  /**
   * 0..1: how much of that light gathers in a dome over the horizon and under the clouds of the city itself, instead of on all
   * the sky alike. Default 0.
   */
  dome?: number;
  /**
   * For a flight that looks far over water and towns: clouds of finer grain (8 MB, not on `phone` and `low`), sea, haze and
   * sky that meet in one colour, water with gusts, shallows and streaks of lamps, and towns whose lamps read as rooms and
   * streets from afar. Default false: as before. The clouds' grain is settled before the first frame.
   */
  vista?: boolean;
}

/** One of the lights of a stadium: a mast full of lamps, or a line of them under the edge of a roof. */
export interface FloodLamp {
  /** The middle of it. */
  position: Rgb;
  /** Unit, level: which way it is long. Metres to each side, and up and down: large ones cast soft shadows. */
  axis: Rgb;
  halfLength: number;
  halfHeight: number;
  /** What it gives the pitch, unit as `Sun.color`. It is evenly lit wherever the lamp hangs, the stands less. */
  color: Rgb;
}
export const MAX_FLOODS = 4;
export const MAX_CASTERS = 32;
/** See `Engine.setFloods`. The pitch lies level at height 0 around the origin. */
export interface FloodsDesc {
  /** At most MAX_FLOODS; none by day only grounds. */
  lamps: readonly FloodLamp[];
  /** Half the length (x) and width (z) of what is lit evenly, metres. */
  pitch: readonly [number, number];
  /** Linear colour of it, for the light it throws back at stands and faces. */
  ground: Rgb;
  /** Everything built, for what lamps and roofs keep dark and dry. */
  min: Rgb;
  max: Rgb;
}
/** Written like `Lights` whenever one likes. */
export interface Floods {
  /** Per lamp 0..1. Starts at 1. */
  readonly power: Float32Array<ArrayBuffer>;
  /**
   * What moves on the pitch and casts fine shadows, from the lamps and from the sun: x, y, z and radius of a ball around each.
   * Nothing else that moves casts any while there are floods. Radius 0: none.
   */
  readonly casters: Float32Array<ArrayBuffer>;
  /**
   * Two per caster: x, y, z of the middle of a boot's sole and 1; 0: none. The ground right under and around them gets dark, in
   * whatever light: that is what makes people stand on it.
   */
  readonly feet: Float32Array<ArrayBuffer>;
  /** 0..1: how far haze glows around the lamps, beyond what `fogDensity` does. */
  haze: number;
  /** 0..1: glare and star shapes on the lens. */
  glare: number;
  /** 0..1: the light of a city on the night sky. */
  glow: number;
  /** 0..1, falling snow; rain is `Environment.rain`. Both stay out from under roofs. */
  snow: number;
  /** 0 or 1: the breath of the tall ones among `casters` shows. */
  cold: number;
}

export const MAX_HEAT = 8;
/** What the camera's glass, shutter and picture desk do. Written like `Camera`. All 0, the default: nothing, at no cost. */
export interface Lens {
  /** Metres from the camera to what is sharp. */
  focus: number;
  /** Width of the opening in metres: a long television lens has some 0.1, 0 has everything in focus. */
  aperture: number;
  /** 0..1: share of the time between two frames of film (1/25 s) that the shutter is open. For replays, not while playing. */
  shutter: number;
  /** Speed of the picture, 1 or slower: in slow motion things smear less far. */
  speed: number;
  /** 0..1: things that rush by smear towards the edges of the picture, what goes along stays sharp. Cheap, for playing. */
  rush: number;
  /** Air that shimmers over something hot: x, y, z, metres of radius each, and how many. At most `MAX_HEAT`. */
  readonly heat: Float32Array<ArrayBuffer>;
  heats: number;
  /** Set it in a frame that shows another place or time: exposure and history begin anew. The engine takes it back. */
  cut: boolean;
  /** Colour of the shade and of what is lit, added to 1: [0.02, 0, -0.03] is a little warmer. */
  shade: Rgb;
  lit: Rgb;
  /** Added to 1. */
  contrast: number;
  saturation: number;
}

/** `phone` is for phones and tablets: little memory first, then as good a picture as fits. */
export type Tier = "phone" | "low" | "medium" | "high" | "ultra";

/** Tiers that must save memory: small textures, no copies for looks alone. */
export const isLean = (tier: Tier): tier is "phone" | "low" => tier === "phone" || tier === "low";

export interface Quality {
  tier: Tier;
  /** Internal resolution divided by output resolution. */
  renderScale: number;
  shadowSize: number;
  ao: boolean;
  reflections: boolean;
  volumetrics: boolean;
  taa: boolean;
  maxParticles: number;
  /** Less memory still, at the cost of sharpness: a phone took the graphics away before. */
  lean?: boolean;
}

export const ParticleKind = { smoke: 0, spark: 1, splash: 2 } as const;

export const PlumeForm = { cloud: 0, chip: 1, trail: 2 } as const;
/**
 * A thing that wheels, floors and wings throw into the air outdoors: dust, spray, stones, threads of mist. A cloud rolls and
 * thins out, a chip falls and bounces, a trail hangs where its source went and joins piece to piece.
 */
export interface Plume {
  form: (typeof PlumeForm)[keyof typeof PlumeForm];
  /** Linear, of what it is made of. */
  color: Rgb;
  /** Opacity 0..1 when it is born. */
  thick: number;
  /** Radius in metres, and what a cloud gains in its life. */
  size: number;
  grows: number;
  /** Seconds, at most. */
  life: number;
  /** m/s^2 upwards, for clouds. */
  rise: number;
  /** 1/s. */
  drag: number;
  /** Share of its source's speed that it takes along. */
  carry: number;
  /** m/s to all sides. */
  spread: number;
}
export const MAX_PLUMES = 16;

/** Of a tyre: metres of width, metres between two points (the more, the longer marks stay), seconds until it fades. */
export interface SkidMark {
  width: number;
  step: number;
  hold: number;
}

/** Never allocates; drops emissions beyond the per-frame budget. */
export interface Effects {
  /** `amount` is the number of particles, fractions accumulate as probability. */
  emit(
    kind: (typeof ParticleKind)[keyof typeof ParticleKind],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    amount: number,
  ): void;
  /** Extends the skid mark of `wheel` (car * 4 + wheel, below 128) to this ground point. 0 lifts the wheel. */
  skid(wheel: number, x: number, y: number, z: number, strength: number): void;
}

/** What races outdoors need more. */
export interface OutdoorEffects extends Effects {
  skid(wheel: number, x: number, y: number, z: number, strength: number, mark?: SkidMark): void;
  /** What `plume` can throw, once, before the first frame. Costs memory only for who calls it. */
  plumes(looks: readonly Plume[]): void;
  /** For stills, before each frame's plumes: another `dt` may have passed without `Engine.render`. */
  undrawn(dt: number): void;
  /** `look`: index into `plumes`. The speed is the source's. `floor`: height of the ground; `thick` scales the opacity. */
  plume(
    look: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    amount: number,
    floor: number,
    thick?: number,
  ): void;
}

/**
 * Where a feature may record work, in frame order.
 *
 * - simulate: compute that needs no scene depth
 * - shadow: shadow atlas
 * - prepass: fills depth, normal, velocity
 * - screen: reads the prepass and last frame's HDR; fills occlusion and reflections
 * - opaque: lit scene into hdr
 * - composite: fog over opaque
 * - transparent: glass, particles
 * - post: hdr to `frame.output`
 */
export const SLOTS = [
  "simulate",
  "shadow",
  "prepass",
  "screen",
  "opaque",
  "composite",
  "transparent",
  "post",
] as const;
export type Slot = (typeof SLOTS)[number];

/**
 * Internal-resolution textures. A new texture is all zeros, and zero always means "no effect", so a
 * consumer works before its producer exists.
 */
export interface Targets {
  readonly width: number;
  readonly height: number;
  /** The canvas; differs from the size above by `quality.renderScale`. */
  readonly outputWidth: number;
  readonly outputHeight: number;
  /** depth32float, reversed: 1 near, 0 infinitely far. */
  readonly depth: GPUTexture;
  /** For passes after the opaque one that sample the depth they test. Tier `phone`: a copy of it, else `depth` itself. */
  readonly sampledDepth: GPUTexture;
  /** rgba16float: world normal xyz, roughness. */
  readonly normal: GPUTexture;
  /** rg16float: current minus previous position in UV units, without jitter. */
  readonly velocity: GPUTexture;
  /** rgba8unorm: r = occlusion, 0 open. */
  readonly occlusion: GPUTexture;
  /** rgba16float, half resolution: reflected radiance times confidence, confidence. */
  readonly reflections: GPUTexture;
  /** rgba16float, scene-linear before exposure. */
  readonly hdr: GPUTexture;
  /** Last frame's `hdr`, or its TAA result. */
  readonly history: GPUTexture;
  /**
   * rgba16float, 3D, `FOG_SIZE`: light scattered between the camera and a point, and the part of what
   * is behind it that the air swallows. Written before `composite`; read it with `fog_at`.
   */
  readonly fog: GPUTexture;
}
export const FOG_SIZE = [160, 90, 64] as const;

/** Everything a feature gets when created. */
export interface EngineContext {
  readonly device: GPUDevice;
  readonly outputFormat: GPUTextureFormat;
  readonly quality: Readonly<Quality>;
  readonly environment: Readonly<Environment>;
  /** Group 0 of every pipeline: the bindings in common.wgsl. */
  readonly globalsLayout: GPUBindGroupLayout;
  /** Prefix for every shader module: globals, lights, helpers. */
  readonly common: string;
}

export interface Frame {
  readonly encoder: GPUCommandEncoder;
  readonly globals: GPUBindGroup;
  readonly targets: Targets;
  /** The canvas. Only the last post pass writes it. */
  readonly output: GPUTextureView;
  readonly index: number;
  readonly dt: number;
  readonly time: number;
  /** Spread into a pass descriptor to show the pass in `stats`. */
  timestamps(label: string): { timestampWrites?: GPURenderPassTimestampWrites };
}

export interface Feature {
  readonly name: string;
  /** Called before the first frame and after every size change. Build size-dependent bind groups here. */
  resize?(targets: Targets): void;
  readonly passes: Partial<Record<Slot, (frame: Frame) => void>>;
  destroy?(): void;
  /** `setFloods` was called, behind the loading screen: compile what only a stadium needs, or the first frame that uses it halts. */
  prepare?(): void;
  /** `ready` was called: ask for the pipelines that the next frame would ask for, and draw nothing. */
  warm?(): void;
}

export interface Stats {
  drawCalls: number;
  /** Mesh pieces rejected on the GPU before drawing, a few frames old. */
  culled: number;
  /** Rooms of `setRooms` drawn, in the mirror too. All of them while the camera is outside. */
  rooms: number;
  /** Lights that can reach what is drawn. The others cost nothing. */
  lamps: number;
  /** Triangles sent to the main view after culling, a few frames old. */
  triangles: number;
  /** GPU milliseconds per label, empty without timestamp-query. */
  gpu: Map<string, number>;
  /** GPU milliseconds per label of the newest frame read back, not smoothed, without passes that did not run. */
  gpuFrame: Map<string, number>;
  /** Counts up with every frame read back. */
  gpuFrames: number;
  /** From its first pass to its last, ms. */
  gpuSpan: number;
}

export interface Engine {
  readonly context: EngineContext;
  readonly camera: Camera & Required<Pick<Camera, "up">>;
  readonly lights: Lights;
  readonly environment: Environment;
  readonly effects: OutdoorEffects;
  readonly beams: Beams;
  readonly lens: Lens;
  readonly stats: Stats;
  addMesh(data: MeshData): MeshId;
  /** Room for meshes that come and go. Before the first frame it costs only its own bytes, later the buffer is copied. */
  reserveMeshes(bytes: number): void;
  addMaterial(material: Material): MaterialId;
  /**
   * For `Material.picture`. Empty until the first `update`. With `Quality.lean` pictures are kept at half of their size;
   * `reduced`: the source was made small for that already, so keep all of it.
   */
  createPicture(width: number, height: number, reduced?: boolean): Picture;
  /**
   * Finer pictures for parts of what materials show, instead of the ones before; at most 16. For looking at one closely:
   * only the part in view needs its full resolution.
   */
  setPictureDetails(details: readonly PictureDetail[]): void;
  /** Another picture for a material that was made with one, such as a sharper one from close by. */
  setPicture(material: MaterialId, picture: Picture | null): void;
  createTransforms(capacity: number): Transforms;
  addBatch(desc: BatchDesc): Batch;
  /** Gone for good, not only hidden. Not for a material with a picture. */
  removeBatch(batch: Batch): void;
  /** Gives the room of a mesh to those added later. Remove its batches first; an impostor or a skin must not use it. */
  removeMesh(mesh: MeshId): void;
  /** Needs about 6 MB of GPU memory per call on high and ultra, 1.4 MB below. */
  addImpostor(desc: ImpostorDesc): Batch;
  setMaterialTextures(textures: MaterialTextures): void;
  /** Replaces all probes, at most MAX_PROBES. Without any, paint reflects `environment.ambient`. */
  setReflectionProbes(probes: readonly ReflectionProbe[]): void;
  /**
   * The box in which daylight is followed as it bounces off the static scene: shade then has the light
   * and the colour that its surroundings give it. Without it, `sky` lights every surface as if it stood in the
   * open. Null for none, the default. One box around what players see from inside is right.
   * `smallest`: meshlets of a smaller radius than this times their distance from a capture are left out of it.
   * Default 0; 0.03 is far below its pixels and saves most of the work where there is much fine detail.
   */
  setLightVolume(box: { min: Rgb; max: Rgb; smallest?: number } | null): void;
  /** Null for none, the default. */
  setMirror(mirror: Mirror | null): void;
  /**
   * Splits the scene for occlusion: a room is drawn when the camera is in it or sees it through open
   * portals. Outside all rooms everything is drawn. At most MAX_ROOMS. A light belongs to the room it
   * hangs in and shines on through open portals. With rooms the fog keeps its detail for indoors.
   */
  setRooms(rooms: readonly Room[], portals: readonly Portal[]): Rooms;
  /**
   * A stadium: floodlights, fine shadows of who is on the pitch, light in the haze, rain and snow against the lamps. Null for
   * none, the default. Shaders of one's own: `flood_*` in renderer/floods.wgsl. Once, before the first frame.
   * @experimental
   */
  setFloods(floods: FloodsDesc | null): Floods;
  /**
   * What `setFloods` returned; before it, something that nobody reads.
   * @experimental
   */
  readonly floods: Floods;
  /** Null for none, the default. Outdoor worlds: outdoor/README.md. */
  setTerrain(terrain: Terrain | null): void;
  /**
   * After writing other values into the `heights`, `cover` and `streets.cover` of the terrain that is set: shows them within a box of
   * metres. For land that is shaped while the game runs; costs far less than `setTerrain`. Land beyond, grass and water stay.
   */
  reshapeTerrain(x0: number, z0: number, x1: number, z1: number): void;
  /**
   * Lets the water of a `NaturalLand` stand `level` metres higher: a flood. `wet`: a byte per height of the terrain, 255 where the
   * water gets to, 0 where low land stays dry behind a dike; copied, and kept when left out. Costs nothing per frame.
   */
  raiseWater(level: number, wet?: Uint8Array<ArrayBuffer>): void;
  /** After `setTerrain`. Null for none, the default. */
  setGrass(grass: GrassDesc | null): void;
  /** x, y, z and radius of who walks through the grass: it leans away. Radius 0: nothing. Set as you like. */
  readonly bend: Float32Array<ArrayBuffer>;
  addWater(water: WaterDesc): Water;
  /**
   * Buildings by the hundred thousand, see outdoor/city.ts.
   * @experimental
   */
  addCityBlock(block: CityBlockDesc): CityBlock;
  /**
   * House fronts of a game's own, for buildings of the kinds 78 to 127: WGSL with `own_grid`, `own_pane` and `own_front`, as in
   * outdoor/city_own.wgsl, which may use what city_town.wgsl and city_shade.wgsl have. Before the first `addCityBlock`.
   * @experimental
   */
  setCityFronts(wgsl: string | null): void;
  /**
   * What lies on the ground of a square of a city, for a terrain with `streets`: outdoor/streets.ts.
   * @experimental
   */
  addStreetTile(tile: StreetTileDesc): StreetTile;
  /** At most MAX_PANES. */
  addPane(pane: PaneDesc): Pane;
  /**
   * See outdoor/crowd.ts. Each has its own shapes, things and lanes; make them once and keep them.
   * @experimental
   */
  addCrowd(desc: CrowdDesc): Crowd;
  /**
   * Once per world, see outdoor/fans.ts.
   * @experimental
   */
  addFans(desc: FansDesc): Fans;
  /** @experimental */
  addNet(net: NetDesc): Net;
  /** @experimental */
  setTurf(turf: TurfDesc): Turf;
  /** @experimental */
  setTrack(track: TrackDesc): Track;
  /**
   * For at most `capacity` shapes. Once per use, they are never taken away.
   * @experimental
   */
  addOverlay(capacity: number): OverlayLayer;
  /** @experimental */
  readonly overlayField: OverlayField;
  addSkin(skin: SkinDesc): SkinId;
  /**
   * Once. People whose surface the game paints, for `addCharacter`.
   * @experimental
   */
  addFigures(desc: FiguresDesc): Figures;
  /**
   * `like` shares that character's `matrices`, for more of the same body with the same bones. With the
   * same `skin` it also shares the bent vertices: another material over the same shape.
   */
  addCharacter(skin: SkinId, material: MaterialId, like?: Character): Character;
  /** With all its characters. Their memory goes to what comes next. */
  removeSkin(skin: SkinId): void;
  /** Output size in physical pixels. */
  resize(width: number, height: number): void;
  /** Sets `quality.renderScale` and rebuilds the targets if their size changes. Keeps the canvas. */
  setRenderScale(scale: number): void;
  /**
   * Resolves when everything asked for so far is compiled: call it after the scene is built and before the first
   * `render`, which otherwise waits for each shader in turn, many seconds on a first visit. `startLoop` does it.
   */
  ready(): Promise<void>;
  /** What of the start is asked for and done so far, shaders and textures, for a loading bar. It grows while a scene is built. */
  readonly work: { readonly asked: number; readonly done: number };
  /** The GPU has enough to do: a frame now would only wait behind others. Skip it, `startLoop` does. Always true once the graphics are lost. */
  readonly busy: boolean;
  /** Milliseconds since the oldest work that the GPU has not finished was handed over, 0 for none. */
  readonly late: number;
  /** Milliseconds that the GPU took for the last frame that it finished, Infinity before the first. */
  readonly took: number;
  /** Shadows or reflections of what is in sight are still missing: a loading picture may wait for them. */
  readonly unfinished: boolean;
  /** While true the GPU gets nothing new: neither frames nor what is still being loaded. */
  hold(value: boolean): void;
  render(dt: number): void;
  /**
   * For tests: how much of the sun reaches points (x, y, z and an unused fourth each) in the picture, 0..1,
   * as of the last frame.
   */
  measureSun(points: Float32Array<ArrayBuffer>): Promise<Float32Array>;
  destroy(): void;
}
