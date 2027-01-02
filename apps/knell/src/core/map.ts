/** Tolmere, the drowned city: floors, doors, lifts, who stands where. Metres; x to the east, z to the south, y up. */
import type { Head, Kind, Tone } from "./tuning";

export type District = "quays" | "sluice" | "garth" | "nave" | "crown";
export type Style =
  | "stair" // the shaft one came down
  | "lane"
  | "square"
  | "yard"
  | "terrace"
  | "passage"
  | "vault" // low, dark, brick
  | "cistern"
  | "basin"
  | "rope"
  | "walk" // around the garden
  | "garden"
  | "chapel"
  | "books"
  | "court"
  | "nave"
  | "choir"
  | "gears"
  | "belfry"
  | "water";

/** Level, or rising from its low x or z side to the high one. */
export type Floor = number | { along: "x" | "z"; from: number; to: number };
export interface Region {
  id: string;
  box?: readonly [x0: number, z0: number, x1: number, z1: number];
  disc?: readonly [x: number, z: number, r: number];
  y: Floor;
  /** Height of the ceiling; null: open up to the water. */
  ceil: number | null;
  style: Style;
  district: District;
  /** Water: nobody walks there, but one sees across. */
  pit?: boolean;
}
const R = (
  id: string,
  district: District,
  style: Style,
  box: readonly [number, number, number, number],
  y: Floor,
  ceil: number | null = null,
  pit = false,
): Region => ({ id, district, style, box, y, ceil, pit });
const D = (
  id: string,
  district: District,
  style: Style,
  disc: readonly [number, number, number],
  y: Floor,
  ceil: number | null = null,
  pit = false,
): Region => ({ id, district, style, disc, y, ceil, pit });

/** Later ones lie over earlier ones. */
export const REGIONS: readonly Region[] = [
  // The Lower Quays: daylight through the water, canals.
  D("stairfoot", "quays", "stair", [0, 0, 7], 0),
  R("stair-out", "quays", "passage", [-1.6, -11, 1.6, -6.4], 0, 3.6),
  R("lane", "quays", "lane", [-3.5, -24, 3.5, -11], 0),
  R("lane-out", "quays", "passage", [-2, -27.5, 2, -24], 0, 4),
  R("market", "quays", "square", [-24, -58, 18, -27.5], 0),
  R("canal", "quays", "water", [-24, -46, 6, -40], -1.3, null, true),
  R("bridge", "quays", "square", [-13, -46.2, -9, -39.8], 0),
  R("terrace-steps", "quays", "lane", [18, -37, 27, -32], { along: "x", from: 0, to: 3 }),
  R("terrace", "quays", "terrace", [27, -44, 44, -24], 3),
  R("terrace-out", "quays", "passage", [34, -24, 37.5, -20], 3, 6.6),
  R("back-steps", "quays", "vault", [34, -20, 37.5, -8], { along: "z", from: 3, to: 0 }, 6.6),
  R("back-lane", "quays", "vault", [5.4, -3.6, 37.5, -0.4], 0, 3.8),
  R("back-turn", "quays", "vault", [34, -8, 37.5, -0.4], 0, 3.8),
  R("yard-gate", "quays", "passage", [-6, -62.6, -1, -58], 0, 5),
  D("yard", "quays", "yard", [-3.5, -78, 16], 0),
  // The Sluice: under the town, dark, a finger of water on the floor.
  R("sluice-door", "sluice", "passage", [-26, -80, -18.6, -76], 0, 4),
  R("sluice-steps", "sluice", "vault", [-42, -80, -26, -76], { along: "x", from: -6, to: 0 }, 4),
  R("cistern", "sluice", "cistern", [-84, -92, -42, -56], -6, 1.6),
  R("cistern-out", "sluice", "passage", [-57, -56, -53, -53], -6, -2.4),
  R("sluice-room", "sluice", "chapel", [-61, -53, -49, -44], -6, -1.4),
  R("tunnel", "sluice", "vault", [-57, -44, -53, -5], -6, -2.4),
  R("hoist", "sluice", "vault", [-58, -5, -52, 1], -6, 5),
  R("hoist-out", "sluice", "passage", [-52, -4, -48, 0], 0, 3.6),
  R("ropewalk", "sluice", "rope", [-48, -7, -11, 4], 0, 5.4),
  R("ropewalk-out", "sluice", "passage", [-11, -1.8, -6.4, 1.8], 0, 3.6),
  R("basin-door", "sluice", "passage", [-91, -76, -84, -72], -6, -2),
  D("basin", "sluice", "water", [-108, -74, 18], -7.4, 8, true),
  D("island", "sluice", "basin", [-108, -74, 11.5], -6, 8),
  R("causeway", "sluice", "basin", [-98, -76, -89.9, -72], -6, 8),
  R("hollow-door", "sluice", "passage", [-66, -96, -63, -92], -6, -3),
  R("hollow-room", "sluice", "chapel", [-71, -106, -58, -96], -6, -1.6),
  // The Garth: the cloister, pale stone and weed that grows upwards.
  R("garth-door", "garth", "passage", [11.6, -80, 20, -76], 0, 4),
  R("garth-steps", "garth", "vault", [20, -80, 32, -76], { along: "x", from: 0, to: 4 }, 8),
  R("walk", "garth", "walk", [32, -104, 80, -60], 4, 9.4),
  R("garden", "garth", "garden", [39, -97, 73, -67], 4),
  D("pond", "garth", "water", [56, -82, 5.5], 3, null, true),
  R("lodge-door", "garth", "passage", [65, -60, 69, -57], 4, 7.4),
  R("lodge", "garth", "chapel", [60, -57, 74, -46], 4, 9),
  R("lodge-way", "garth", "vault", [38, -55, 60, -51.5], 4, 7.6),
  R("lodge-steps", "garth", "vault", [38, -51.5, 41.5, -44], { along: "z", from: 4, to: 3 }, 7),
  R("books-door", "garth", "passage", [50, -108, 54, -104], 4, 8),
  R("books", "garth", "books", [36, -128, 72, -108], 4, 14),
  R("court-door", "garth", "passage", [72, -121, 77, -116], 4, 9),
  R("court", "garth", "court", [77, -133, 107, -103], 4),
  R("shell-door", "garth", "passage", [80, -84, 84, -80.5], 4, 7.4),
  R("shell-room", "garth", "chapel", [84, -89, 96, -76], 4, 9),
  // The Nave.
  R("great-door", "nave", "passage", [-6.5, -98.5, -0.5, -93.4], 0, 8),
  R("narthex", "nave", "chapel", [-16, -107, 9, -98.5], 0, 9),
  R("nave-steps", "nave", "nave", [-9, -112, 2, -107], { along: "z", from: 2, to: 0 }, 26),
  R("nave", "nave", "nave", [-19, -168, 12, -112], 2, 26),
  R("font-door", "nave", "passage", [-23, -123, -19, -119], 2, 6),
  R("font", "nave", "chapel", [-35, -128, -23, -114], 2, 8),
  R("west-door", "nave", "passage", [-23, -148, -19, -143], 2, 7),
  R("west-arm", "nave", "chapel", [-42, -155, -23, -136], 2, 13),
  R("west-lift-door", "nave", "passage", [-46, -148, -42, -144], 2, 5.6),
  R("west-lift", "nave", "vault", [-52, -149, -46, -143], -6, 7),
  R("undercroft", "nave", "vault", [-51, -143, -47, -92], -6, -2.6),
  R("east-door", "nave", "passage", [12, -148, 16, -143], 2, 7),
  R("east-arm", "nave", "chapel", [16, -155, 35, -136], 2, 13),
  R("choir-door", "nave", "passage", [-7, -173, 0, -168], 2, 10),
  R("choir", "nave", "choir", [-21, -207, 14, -173], 2, 26),
  R("crown-door", "nave", "passage", [14, -194, 18, -190], 2, 6),
  // The Crown: the tower above the water's underside, bronze, timber and light.
  R("crown-lift", "crown", "gears", [18, -195, 24, -189], 2, 38),
  R("crown-in", "crown", "passage", [24, -194, 28, -190], 30, 34),
  R("ringing", "crown", "gears", [28, -204, 48, -180], 30, 42),
  R("ringing-out", "crown", "passage", [36, -208, 40, -204], 30, 34),
  R("clockwork", "crown", "gears", [24, -236.5, 48, -208], 30, 48),
  R("clock-out", "crown", "passage", [48, -214, 52, -210], 30, 34.5),
  R("landing", "crown", "belfry", [52, -214, 56, -210], 30),
  R("ramp", "crown", "belfry", [52, -232, 56, -214], { along: "z", from: 36, to: 30 }),
  R("ramp-top", "crown", "belfry", [52, -250, 56, -232], 36),
  D("belfry", "crown", "belfry", [36, -256, 18], 36),
];

export type DoorKind =
  | "latch" // opens from one side only, then stays open
  | "note" // sings with bells that one has stilled
  | "hollow" // a wall that gives way to a heavy blow
  | "veil" // falling water; closed while a great bell sounds
  | "gate"; // of a lift
export interface Door {
  id: string;
  kind: DoorKind;
  box: readonly [number, number, number, number];
  y: number;
  high: number;
  /** Of a latch: where one has to stand. */
  side?: "n" | "s" | "e" | "w";
  /** Of a note: great bells that have to be stilled. */
  needs?: readonly string[];
  boss?: string;
  lift?: string;
  /** Which end of the lift. */
  end?: 0 | 1;
}
export const DOORS: readonly Door[] = [
  { id: "back", kind: "latch", box: [34, -22.4, 37.5, -21.6], y: 3, high: 3.6, side: "n" },
  { id: "ropewalk", kind: "latch", box: [-9.2, -1.8, -8.4, 1.8], y: 0, high: 3.6, side: "w" },
  { id: "lodge", kind: "latch", box: [38, -45.4, 41.5, -44.6], y: 3, high: 3.8, side: "n" },
  { id: "sluice", kind: "note", box: [-21.4, -80, -20.6, -76], y: 0, high: 4, needs: ["osmund"] },
  { id: "garth", kind: "note", box: [14.6, -80, 15.4, -76], y: 0, high: 4, needs: ["osmund"] },
  {
    id: "great",
    kind: "note",
    box: [-6.5, -96.6, -0.5, -95.4],
    y: 0,
    high: 8,
    needs: ["merrow", "prime"],
  },
  { id: "hollow", kind: "hollow", box: [-66, -94.6, -63, -93.4], y: -6, high: 3 },
  { id: "shell", kind: "hollow", box: [81.4, -84, 82.6, -80.5], y: 4, high: 3.4 },
  { id: "yard-veil", kind: "veil", box: [-6, -62, -1, -61.6], y: 0, high: 5, boss: "osmund" },
  { id: "basin-veil", kind: "veil", box: [-90.6, -76, -90.2, -72], y: -6, high: 4, boss: "merrow" },
  { id: "court-veil", kind: "veil", box: [76, -121, 76.4, -116], y: 4, high: 5, boss: "prime" },
  { id: "choir-veil", kind: "veil", box: [-7, -172.6, 0, -172.2], y: 2, high: 8, boss: "cantor" },
  { id: "belfry-veil", kind: "veil", box: [52, -249.4, 56, -249], y: 36, high: 5, boss: "ashlar" },
  { id: "crown", kind: "note", box: [15.6, -194, 16.4, -190], y: 2, high: 4, needs: ["cantor"] },
  {
    id: "hoist-low",
    kind: "gate",
    box: [-57, -5.3, -53, -4.9],
    y: -6,
    high: 3.6,
    lift: "hoist",
    end: 0,
  },
  {
    id: "hoist-high",
    kind: "gate",
    box: [-52.1, -4, -51.7, 0],
    y: 0,
    high: 3.6,
    lift: "hoist",
    end: 1,
  },
  {
    id: "west-low",
    kind: "gate",
    box: [-51, -143.1, -47, -142.7],
    y: -6,
    high: 3.4,
    lift: "west-lift",
    end: 0,
  },
  {
    id: "west-high",
    kind: "gate",
    box: [-46.3, -148, -45.9, -144],
    y: 2,
    high: 3.6,
    lift: "west-lift",
    end: 1,
  },
  {
    id: "crown-low",
    kind: "gate",
    box: [17.7, -194, 18.1, -190],
    y: 2,
    high: 4,
    lift: "crown-lift",
    end: 0,
  },
  {
    id: "crown-high",
    kind: "gate",
    box: [23.9, -194, 24.3, -190],
    y: 30,
    high: 4,
    lift: "crown-lift",
    end: 1,
  },
];
export interface Lift {
  /** Its region. */
  id: string;
  /** Low and high. */
  ends: readonly [number, number];
  /** Where it waits at first, and from where alone it can be set going the first time. */
  at: 0 | 1;
  /** Places of the levers outside, low and high. */
  levers: readonly [readonly [number, number], readonly [number, number]];
}
export const LIFTS: readonly Lift[] = [
  {
    id: "hoist",
    ends: [-6, 0],
    at: 0,
    levers: [
      [-53.6, -6.4],
      [-50.6, -0.7],
    ],
  },
  {
    id: "west-lift",
    ends: [-6, 2],
    at: 1,
    levers: [
      [-47.6, -141.4],
      [-44.8, -144.6],
    ],
  },
  {
    id: "crown-lift",
    ends: [2, 30],
    at: 0,
    levers: [
      [17, -190.6],
      [25.4, -190.6],
    ],
  },
];

export interface Cradle {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Where one wakes, seen from it, radians. */
  yaw: number;
  district: District;
  /** Only there once this bell is still. */
  after?: string;
}
export const CRADLES: readonly Cradle[] = [
  { id: "stairfoot", name: "Stairfoot", x: 1.8, z: 1.6, yaw: 0.4, district: "quays" },
  { id: "yard", name: "Tenor Yard", x: -3.5, z: -70, yaw: 0, district: "quays", after: "osmund" },
  { id: "sluice", name: "The Sluice Room", x: -58, z: -48.4, yaw: 1.4, district: "sluice" },
  { id: "lodge", name: "The Porter's Lodge", x: 70.6, z: -50.6, yaw: -1.4, district: "garth" },
  { id: "font", name: "The Font", x: -30, z: -121, yaw: 1.57, district: "nave" },
  { id: "ringing", name: "The Ringing Chamber", x: 42.5, z: -186, yaw: -0.6, district: "crown" },
];

export interface Post {
  kind: Kind;
  x: number;
  z: number;
  /** Where it looks, radians, 0 to the south (+z). */
  yaw?: number;
  /** Does not come back once it is down. */
  once?: boolean;
  boss?: string;
}
const at = (kind: Kind, x: number, z: number, yaw = 0, more: Partial<Post> = {}): Post => ({
  kind,
  x,
  z,
  yaw,
  ...more,
});
export const POSTS: readonly Post[] = [
  at("verger", 0.4, -19, 0),
  // Market
  at("verger", 5, -34, 0.4),
  at("verger", -7, -36, 0.9),
  at("choirling", -18.5, -33, 1.2),
  at("choirling", -20, -35, 1),
  at("choirling", -17, -35.6, 0.6),
  at("buoy", -18.5, -51, 0.6),
  at("verger", 1, -50, -0.2),
  at("hound", 11, -50, 0.5),
  at("choirling", -14.5, -54, 0.4),
  at("choirling", -12.4, -55, 0),
  at("sexton", 37, -36, -1.6),
  at("choirling", 31, -27, -1),
  at("verger", 22, -2, -1.57),
  // The Sluice
  at("wader", -50, -76, 1.57),
  at("choirling", -54, -66, 0.8),
  at("choirling", -56, -67.4, 0.8),
  at("choirling", -54.6, -69, 0.8),
  at("sally", -63, -78, 0),
  at("wader", -72, -64, 0.6),
  at("buoy", -80, -86, 0.8),
  at("wader", -76, -80, 1.2),
  at("sally", -69, -87, 0),
  at("canon", -80.5, -70, 1.4),
  at("choirling", -48, -86, 0.6),
  at("choirling", -50, -87.5, 0.6),
  at("hound", -55, -30, 3.1),
  at("sally", -55, -17, 0),
  at("verger", -30, -2, -1.57),
  at("verger", -22, 0.5, -1.57),
  at("stray", -44.6, 1.6, -1.2, { once: true }),
  at("sexton", -64.5, -103, 0, { once: true }),
  // The Garth
  at("canon", 36, -90, 0),
  at("verger", 35, -72, 2.6),
  at("hound", 45, -73, -1.2),
  at("hound", 47, -71, -1.2),
  at("wader", 64, -90, -0.8),
  at("precentor", 56, -93.5, 0),
  at("verger", 49, -90, -0.4),
  at("choirling", 66, -73, -0.8),
  at("choirling", 68, -75, -0.8),
  at("choirling", 65, -76, -0.8),
  at("canon", 76.5, -70, -1.57),
  at("canon", 47, -114, 0),
  at("canon", 58, -120, 0),
  at("precentor", 68, -124, -0.6),
  at("sally", 53, -122, 0),
  at("wader", 41, -123, 0.8),
  at("stray", 88, -87, 0.5, { once: true }),
  // The Nave
  at("verger", -11, -103, 0),
  at("verger", 5, -103, 0),
  at("canon", -3.5, -121, 0),
  at("choirling", -14, -126, 1),
  at("choirling", -15.6, -127, 1),
  at("choirling", -14, -129, 1),
  at("precentor", -3.5, -139, 0),
  at("sexton", 3, -136, 0),
  at("hound", 8, -128, -1),
  at("sally", -9, -133, 0),
  at("wader", -10, -152, 0.4),
  at("wader", 3, -153, -0.4),
  at("buoy", -3.5, -163, 0),
  at("sexton", -34, -145, 1.57),
  at("canon", -28, -152, 0.6),
  at("verger", -26, -139, 1),
  at("canon", 24, -140, -1.2),
  at("hound", 30, -150, -1.2),
  at("hound", 31, -146, -1.4),
  at("precentor", 32, -140, -1),
  at("hound", -49, -120, 3.1),
  at("sally", -49, -106, 0),
  // The Crown
  at("canon", 38, -200, 0),
  at("sally", 34, -190, 0),
  at("sexton", 36, -226, 0),
  at("precentor", 29, -233, 0.8),
  at("canon", 44, -219, -0.8),
  at("hound", 30, -216, 0.8),
  at("hound", 27.5, -219, 0.8),
  at("sally", 42, -232, 0),
  at("wader", 54, -222, 0),
  at("choirling", 53, -236, 0),
  at("choirling", 55, -238, 0),
  at("choirling", 54, -240, 0),
  // The great bells
  at("osmund", -3.5, -85, 0, { boss: "osmund" }),
  at("merrow", -108, -88, 0, { boss: "merrow" }),
  at("prime", 95, -114, -1.57, { boss: "prime" }),
  at("compline", 95, -122, -1.57, { boss: "prime" }),
  at("cantor", -3.5, -202, 0, { boss: "cantor" }),
  at("ashlar", 36, -262, 0, { boss: "ashlar" }),
];

/** Where the great bells are met: for the rush and the toll of the day, too. */
export interface Arena {
  boss: string;
  region: string;
  /** Middle, and how far one can go from it. */
  x: number;
  z: number;
  r: number;
  /** One stands here at first. */
  from: readonly [number, number, number];
}
export const ARENAS: readonly Arena[] = [
  { boss: "osmund", region: "yard", x: -3.5, z: -78, r: 15, from: [-3.5, -66, Math.PI] },
  { boss: "merrow", region: "island", x: -108, z: -74, r: 11, from: [-99, -74, -Math.PI / 2] },
  { boss: "prime", region: "court", x: 92, z: -118, r: 14, from: [80, -118, Math.PI / 2] },
  { boss: "cantor", region: "choir", x: -3.5, z: -190, r: 17, from: [-3.5, -177, Math.PI] },
  { boss: "ashlar", region: "belfry", x: 36, z: -256, r: 17, from: [49, -252, -Math.PI / 2] },
];

export type Gift = { bronze: number } | { head: Head } | { tone: Tone } | { phial: 1 };
export interface Mould {
  id: string;
  x: number;
  z: number;
  yaw?: number;
  gives: Gift;
}
/** Casting moulds that the founders left: what is in them has never been rung. */
export const MOULDS: readonly Mould[] = [
  { id: "lane", x: -2.6, z: -13, yaw: 1.57, gives: { bronze: 40 } },
  { id: "market", x: -22, z: -56, yaw: 0.8, gives: { bronze: 120 } },
  { id: "terrace", x: 42, z: -26, yaw: -2.4, gives: { head: "fork" } },
  { id: "quay-phial", x: 15.6, z: -55.6, yaw: -0.8, gives: { phial: 1 } },
  { id: "cistern", x: -82, z: -58, yaw: 2.2, gives: { bronze: 260 } },
  { id: "hollow", x: -68.6, z: -98.6, yaw: 1.2, gives: { head: "anvil" } },
  { id: "sluice-phial", x: -44, z: -90, yaw: -0.8, gives: { phial: 1 } },
  { id: "ropewalk", x: -13, z: 2.6, yaw: -1.9, gives: { tone: "drone" } },
  { id: "garden", x: 71, z: -95, yaw: -0.8, gives: { bronze: 320 } },
  { id: "books", x: 38, z: -110, yaw: 2.2, gives: { tone: "lull" } },
  { id: "garth-phial", x: 94, z: -78, yaw: -2.4, gives: { phial: 1 } },
  { id: "shell", x: 94.4, z: -87, yaw: -0.8, gives: { head: "clapper" } },
  { id: "west", x: -40, z: -153, yaw: 0.8, gives: { tone: "warmth" } },
  { id: "east", x: 33, z: -153, yaw: -0.8, gives: { head: "crown" } },
  { id: "nave-phial", x: 10, z: -166, yaw: -0.8, gives: { phial: 1 } },
  { id: "undercroft", x: -49, z: -94, yaw: 3.14, gives: { bronze: 500 } },
  { id: "crown", x: 25.6, z: -234.6, yaw: 0.8, gives: { tone: "echo" } },
  { id: "crown-bronze", x: 30, z: -182, yaw: 2.2, gives: { bronze: 800 } },
];

export interface Name {
  id: string;
  x: number;
  z: number;
  /** Of a small bell that nobody remembers. */
  name: string;
  says: string;
}
/** Seven name plates, broken off the small bells. Who has them all can call the peal together again. */
export const NAMES: readonly Name[] = [
  {
    id: "wren",
    x: 26.4,
    z: -1.2,
    name: "Wren",
    says: "Rung for the bakers, at four in the morning. Apologises for it in raised letters.",
  },
  {
    id: "little-ede",
    x: 28.4,
    z: -42.6,
    name: "Little Ede",
    says: "Cast from the buttons of a drowned crew. Rung for boats that are late.",
  },
  {
    id: "hob",
    x: -61,
    z: -104.6,
    name: "Hob",
    says: "Cracked in the mould and hung anyway. Someone wrote: he tries.",
  },
  {
    id: "sister-may",
    x: 78.4,
    z: -101.6,
    name: "Sister May",
    says: "Rung on the first warm day of the year. In some years she waited until June.",
  },
  {
    id: "the-widow",
    x: 70.6,
    z: -126.6,
    name: "The Widow",
    says: "Gave her rings for the bronze. The note is a little higher than it should be.",
  },
  {
    id: "corbel",
    x: 18,
    z: -153.6,
    name: "Corbel",
    says: "Rung to call the masons down for supper. They could not hear him. They came at the smell.",
  },
  {
    id: "anselm",
    x: 46.4,
    z: -235,
    name: "Anselm",
    says: "The last one cast. Never rung. The founder's mark is yours.",
  },
];

export interface Board {
  id: string;
  x: number;
  z: number;
  yaw?: number;
  title: string;
  says: string;
}
/** Peal boards, as ringers hang them up. */
export const BOARDS: readonly Board[] = [
  {
    id: "stair",
    x: -3.8,
    z: -4.4,
    yaw: 0.7,
    title: "At the foot of the stair",
    says: "Tolmere lies under the sea, and the sea does not touch it. The bells hold the water up. They have rung since the flood without a rest, and it has driven them mad.",
  },
  {
    id: "lane",
    x: 3,
    z: -21.5,
    yaw: -1.57,
    title: "On ringing and being rung",
    says: "Every bell here counts before it strikes. Watch the ring close on it, or listen. Strike the bell on its last stroke and it is still.",
  },
  {
    id: "market",
    x: 7.6,
    z: -29,
    yaw: 0,
    title: "To all vergers",
    says: "A cracked bell cannot be stilled. If the ring is broken, be somewhere else.",
  },
  {
    id: "yard",
    x: -0.2,
    z: -56.6,
    yaw: 0,
    title: "Osmund",
    says: "Cast in the wet year, nine tons. Tam Osmund rang him for fifty years and would not let go of the rope.",
  },
  {
    id: "sluice",
    x: -44,
    z: -72,
    yaw: 0,
    title: "Keep the lamps low",
    says: "What lives in the basin follows light, and what it follows it swallows. It took the storm bell in one piece.",
  },
  {
    id: "garth",
    x: 34,
    z: -82.6,
    yaw: 1.57,
    title: "Two sisters",
    says: "Prime rings the first hour and Compline the last. Between them there was once a day.",
  },
  {
    id: "books",
    x: 55,
    z: -109.4,
    yaw: 0,
    title: "The method",
    says: "A stilled bell gives its note to whoever stilled it. Doors that were hung to that note will open. The great door wants two.",
  },
  {
    id: "nave",
    x: -13,
    z: -114,
    yaw: 0,
    title: "The Cantor",
    says: "Nine choirs were lost in one night. The organ still had their breath in it, and went on without them.",
  },
  {
    id: "crown",
    x: 46.4,
    z: -202,
    yaw: -1,
    title: "To the one who comes after",
    says: "If the bells stop, the sea comes down. If they go on, nobody down here will ever sleep. I could not decide. I have rung since then. A.",
  },
];

/** Pell keeps the lamps, and is met at some of the fires. */
export interface Visit {
  x: number;
  z: number;
  yaw: number;
  /** Stands here from the time that this bell is still until that one is. */
  from?: string;
  until?: string;
  says: readonly string[];
}
export const VISITS: readonly Visit[] = [
  {
    x: -2.6,
    z: 3.2,
    yaw: 0.9,
    until: "osmund",
    says: [
      "You came down the stair. People mostly go up it. I am Pell, I keep the lamps.",
      "You are a founder, that is a founder's hammer. Good. The fires in the cradles still burn, and nobody has poured anything in years.",
      "Through the lane and over the market is Osmund's yard. He was the kindest of them. Mind the crooks.",
    ],
  },
  {
    x: -6.4,
    z: -68.6,
    yaw: -0.4,
    from: "osmund",
    until: "cantor",
    says: [
      "He stopped. I had forgotten what it is like between two strokes.",
      "Now you have his note. The two side doors were hung to it: the cisterns are to the west, the cloister to the east. Take the one you like, you will need both.",
      "The great door wants two notes at once, Merrow's and the sisters'. I would knock, but I only have knuckles.",
    ],
  },
  {
    x: 45.6,
    z: -183.4,
    yaw: -1.2,
    from: "cantor",
    until: "ashlar",
    says: [
      "Do you see the light? We are almost at the skin of it. You could put your hand in the sea from here.",
      "Ashlar is up there. Taught you, didn't they. They have rung the first bell by hand for longer than I have been alive.",
      "Whatever you decide, I will put the lamps out properly. It should be done properly.",
    ],
  },
];

/** Columns and other things that one walks around. `high`: over 1.2 the camera keeps off them, too. */
export interface Block {
  x: number;
  z: number;
  /** Radius, or half sizes along x and z. */
  r: number | readonly [number, number];
  high: number;
  what:
    | "column"
    | "pier"
    | "stall"
    | "crates"
    | "well"
    | "tomb"
    | "shelf"
    | "bench"
    | "statue"
    | "cart"
    | "wheel"
    | "tree"
    | "bell"
    | "font"
    | "desk";
  region: string;
  yaw?: number;
}
export const BLOCKS: readonly Block[] = (() => {
  const out: Block[] = [];
  const put = (
    region: string,
    what: Block["what"],
    x: number,
    z: number,
    r: Block["r"],
    high: number,
    yaw = 0,
  ): void => {
    out.push({ region, what, x, z, r, high, yaw });
  };
  // Market: stalls, a fallen bell, boats and crates.
  put("market", "stall", 12.6, -33.6, [1.7, 1.1], 2.6);
  put("market", "stall", 13.4, -40.6, [1.1, 1.7], 2.6);
  put("market", "stall", -3.4, -31.2, [1.7, 1.1], 2.6);
  put("market", "stall", -12.6, -30.8, [1.7, 1.1], 2.6);
  put("market", "bell", 10.5, -45.4, 1.5, 2.2, 0.6);
  put("market", "crates", -22, -30, [1.3, 1.3], 1.6);
  put("market", "crates", 16.2, -48.4, [1.2, 1.4], 1.7);
  put("market", "cart", -4.6, -53.6, [1.4, 0.9], 1.4, 0.3);
  put("market", "well", 3.8, -54.4, 1.2, 1.1);
  put("lane", "crates", 2.7, -14.6, [0.7, 0.9], 1.3);
  put("lane", "crates", -2.8, -22.6, [0.7, 0.8], 1.1);
  put("terrace", "statue", 35.5, -40.6, 0.9, 4);
  put("terrace", "crates", 29, -25.6, [1.2, 0.9], 1.5);
  put("terrace", "bench", 42.6, -34, [0.5, 1.6], 0.9);
  // Tenor Yard: eight broken piers around, so that the ring is not bare.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    put(
      "yard",
      "pier",
      -3.5 + Math.sin(a) * 13.4,
      -78 + Math.cos(a) * 13.4,
      0.75,
      i % 3 === 1 ? 2.2 : 5,
    );
  }
  // The cistern: a forest of columns.
  for (let ix = 0; ix < 7; ix++)
    for (let iz = 0; iz < 6; iz++) put("cistern", "column", -81 + ix * 6, -89 + iz * 6, 0.55, 8);
  for (let i = 0; i < 6; i++)
    put(
      "ropewalk",
      "wheel",
      -44 + i * 6.4,
      i % 2 ? -5.6 : 2.9 - (i === 0 ? 40 : 0),
      [0.9, 0.5],
      1.8,
    );
  put("sluice-room", "desk", -51.4, -46, [1.2, 0.6], 1);
  put("hollow-room", "tomb", -66, -101, [0.7, 1.4], 1.1);
  put("hollow-room", "tomb", -61.6, -100, [0.7, 1.4], 1.1);
  // The cloister: arcades on both sides of the garden's edge.
  for (let i = 0; i <= 10; i++)
    for (const z of [-97, -67]) if (i !== 5) put("walk", "column", 39 + i * 3.4, z, 0.32, 5);
  for (let i = 1; i < 9; i++)
    for (const x of [39, 73])
      if (i !== 4 && i !== 5) put("walk", "column", x, -97 + i * 3.333, 0.32, 5);
  for (const [x, z] of [
    [45, -92],
    [66, -93],
    [45, -78],
    [68, -82],
    [51, -72],
    [61, -71],
  ] as const)
    put("garden", "tree", x, z, 0.35, 7);
  put("lodge", "desk", 63, -48, [1.3, 0.7], 1);
  put("lodge", "bench", 67, -46.9, [1.6, 0.45], 0.9);
  put("shell-room", "tomb", 90, -82.4, [1.4, 0.7], 1.1);
  for (let i = 0; i < 5; i++)
    for (const z of [-124.4, -113.6])
      if (!(i === 4 && z < -120)) put("books", "shelf", 43 + i * 6, z, [0.6, 2.6], 5);
  put("books", "desk", 53, -119, [1.4, 0.8], 1);
  for (const [x, z] of [
    [82, -128],
    [82, -108],
    [102, -128],
    [102, -108],
  ] as const)
    put("court", "pier", x, z, 1, 6);
  // Nave: two rows of great piers, tombs in the aisles.
  for (let i = 0; i < 7; i++)
    for (const x of [-12, 5]) put("nave", "pier", x, -117 - i * 8, 1.15, 24);
  put("nave", "tomb", -16, -138, [0.8, 1.5], 1.1);
  put("nave", "tomb", 9, -120, [0.8, 1.5], 1.1);
  put("nave", "tomb", 9, -140.5, [0.8, 1.5], 1.1);
  for (let i = 0; i < 4; i++)
    for (const x of [-7.6, 0.6]) put("nave", "bench", x, -143.5 - i * 2.4, [1.7, 0.35], 0.95);
  put("font", "font", -33, -116, 0.9, 1.2);
  put("west-arm", "tomb", -33, -140, [1.5, 0.8], 1.1);
  put("west-arm", "statue", -25, -138, 0.8, 4);
  put("east-arm", "tomb", 27, -146, [0.8, 1.5], 1.1);
  put("east-arm", "statue", 33, -138, 0.8, 4);
  // Clockwork.
  for (const [x, z] of [
    [32, -221],
    [41, -228],
    [31, -229.6],
  ] as const)
    put("clockwork", "wheel", x, z, [1.5, 0.6], 3.2);
  put("ringing", "bell", 31.4, -200.6, 1.4, 2.1, 0.4);
  put("ringing", "crates", 46, -198, [1, 1], 1.4);
  // The belfry: stumps of the bell frame.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.25) / 6) * Math.PI * 2;
    put("belfry", "pier", 36 + Math.sin(a) * 15.4, -256 + Math.cos(a) * 15.4, 0.6, 9);
  }
  return out.filter((b) => b.z < 20);
})();

export const regionOf = (id: string): Region => {
  const found = REGIONS.find((r) => r.id === id);
  if (!found) throw new Error(`no region ${id}`);
  return found;
};
/** Height of a region's floor at a place in it. */
export function floorOf(r: Region, x: number, z: number): number {
  if (typeof r.y === "number") return r.y;
  const [x0, z0, x1, z1] = r.box!;
  const t = r.y.along === "x" ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0);
  return r.y.from + (r.y.to - r.y.from) * Math.min(1, Math.max(0, t));
}
export const inside = (r: Region, x: number, z: number, more = 0): boolean => {
  if (r.disc) return (x - r.disc[0]) ** 2 + (z - r.disc[1]) ** 2 <= (r.disc[2] + more) ** 2;
  const [x0, z0, x1, z1] = r.box!;
  return x >= x0 - more && x <= x1 + more && z >= z0 - more && z <= z1 + more;
};
