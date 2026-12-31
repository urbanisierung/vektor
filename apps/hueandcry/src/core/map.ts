/**
 * Palmouth, a port in the shape of a hand: four fingers of quays to the north, the thumb an island in the east, the lines of the palm its
 * avenues. x grows to the east, z to the south, metres. The fingers are drawn straight here and spread by `spread`.
 */
export type P2 = readonly [number, number];
export type StreetClass = "avenue" | "street" | "lane";
/** Metres: half the carriageway, the pavement beside it, m/s that everybody drives. */
export const CLASSES = {
  avenue: { half: 6.2, pave: 3.6, speed: 12 },
  street: { half: 4.4, pave: 2.8, speed: 9.5 },
  lane: { half: 3.6, pave: 1.8, speed: 7.5 },
} as const;
export type DistrictId = "fingers" | "lines" | "mount" | "moon" | "cuff" | "thumb";
export const DISTRICTS: Readonly<Record<DistrictId, string>> = {
  fingers: "The Fingers",
  lines: "The Lines",
  mount: "Mount Vesper",
  moon: "Moonside",
  cuff: "The Cuff",
  thumb: "The Thumb",
};
export interface Street {
  name: string;
  cls: StreetClass;
  points: readonly P2[];
  /** Under a roof between two shares of its length. */
  tunnel?: readonly [number, number];
}
export const spread = ([x, z]: P2): P2 => (z < -112 && x < 230 ? [x + (x + 20) * (-112 - z) * 0.0007, z] : [x, z]); // prettier-ignore

export const STREETS: readonly Street[] = [
  // The lines of the hand.
  { name: "Heart Line", cls: "avenue", points: [[-234, 40], [-170, 34], [-110, 24], [-50, 10], [22, -2], [90, -6], [170, 8]] },
  { name: "Head Line", cls: "avenue", points: [[170, 8], [128, 25], [88, 42], [50, 60], [8, 84], [-44, 108], [-101, 141], [-159, 176], [-200, 200]] },
  { name: "Life Line", cls: "avenue", points: [[170, 8], [158, 50], [128, 98], [104, 150], [92, 205], [88, 262], [87, 318], [86, 345]] },
  { name: "Fate Line", cls: "avenue", points: [[-5, 352], [-4, 296], [0, 240], [4, 180], [6, 130], [8, 84], [22, -2], [34, -46], [39, -95]] },
  { name: "Thumb Road", cls: "avenue", points: [[170, 8], [232, 2], [300, -4]] },
  // Along the water.
  { name: "Canal Street", cls: "street", points: [[-232, -44], [-197, -46], [-110, -46], [-50, -46], [34, -46], [90, -46], [157, -46], [226, -44]] },
  { name: "West Strand", cls: "street", points: [[-232, -44], [-234, 40], [-232, 110], [-213, 188], [-200, 200], [-178, 258], [-130, 318], [-96, 346]] },
  { name: "East Strand", cls: "street", points: [[226, -44], [232, 2], [236, 62], [226, 142], [200, 213], [184, 246], [166, 284], [128, 328], [86, 345]] },
  { name: "Cuff Road", cls: "street", points: [[-96, 346], [-50, 354], [-5, 352], [44, 352], [86, 345]] },
  // Across the palm.
  { name: "Lantern Street", cls: "street", points: [[-170, -46], [-170, 34], [-172, 100], [-159, 176], [-160, 230], [-150, 296]] },
  { name: "Tailor Street", cls: "street", points: [[-110, -46], [-110, 24], [-104, 90], [-101, 141], [-97, 222], [-96, 296], [-96, 346]] },
  { name: "Echo Street", cls: "street", points: [[-50, -46], [-50, 10], [-46, 60], [-44, 108], [-46, 170], [-47, 217], [-49, 290], [-50, 354]] },
  { name: "Copper Street", cls: "street", points: [[90, -46], [90, -6], [88, 42], [82, 96], [62, 150], [50, 210], [46, 284], [44, 352]] },
  { name: "Ring Street", cls: "street", points: [[-232, 110], [-172, 100], [-104, 90], [-62, 88], [-46, 60], [22, 40], [50, 60]] },
  { name: "Station Street", cls: "street", points: [[-211, 192], [-160, 230], [-97, 222], [-47, 217], [2, 220], [50, 210], [92, 205]] },
  { name: "Collar Street", cls: "street", points: [[-150, 296], [-96, 296], [-49, 290], [-4, 296], [46, 284], [88, 285]] },
  { name: "Inkwell Lane", cls: "lane", points: [[-44, 150], [4, 158], [62, 150], [104, 150]] },
  // Mount Vesper.
  { name: "Vesper Road", cls: "street", points: [[128, 98], [168, 92], [198, 116], [196, 150], [168, 158], [142, 188], [168, 208], [200, 213]] },
  { name: "Upper Road", cls: "street", points: [[158, 50], [198, 62], [236, 62]] },
  { name: "Belvedere", cls: "lane", points: [[168, 158], [150, 128], [128, 98]] },
  { name: "Belvedere", cls: "lane", points: [[142, 188], [104, 150]] },
  { name: "Cuff Tunnel", cls: "street", points: [[88, 262], [184, 246]], tunnel: [0.2, 0.82] },
  // The Fingers.
  { name: "Knuckle Row", cls: "street", points: [[-227, -95], [-197, -95], [-167, -95], [-109, -95], [-79, -95], [-49, -95], [9, -95], [39, -95], [69, -95], [127, -95], [157, -95], [187, -95]] },
  { name: "Little Bridge", cls: "street", points: [[-197, -46], [-197, -95]] },
  { name: "Ring Bridge", cls: "street", points: [[-79, -46], [-79, -95]] },
  { name: "Pointer Bridge", cls: "street", points: [[157, -46], [157, -95]] },
  { name: "Little Quay", cls: "street", points: [[-227, -95], [-227, -185], [-227, -262], [-214, -270], [-180, -270], [-167, -262], [-167, -185], [-167, -95]] },
  { name: "Ring Quay", cls: "street", points: [[-109, -95], [-109, -185], [-109, -262], [-109, -326], [-96, -335], [-62, -335], [-49, -326], [-49, -262], [-49, -185], [-49, -95]] },
  { name: "Long Quay", cls: "street", points: [[9, -95], [9, -200], [9, -262], [9, -366], [22, -375], [56, -375], [69, -366], [69, -262], [69, -200], [69, -95]] },
  { name: "Pointer Quay", cls: "street", points: [[127, -95], [127, -200], [127, -265], [127, -316], [140, -325], [174, -325], [187, -316], [187, -265], [187, -200], [187, -95]] },
  { name: "Net Street", cls: "street", points: [[-227, -185], [-167, -185], [-109, -185], [-49, -185]] },
  { name: "Rope Street", cls: "street", points: [[-109, -262], [-49, -262], [9, -262], [69, -262]] },
  { name: "Customs Street", cls: "street", points: [[9, -200], [69, -200], [127, -200], [187, -200]] },
  { name: "Hake Lane", cls: "lane", points: [[-227, -228], [-167, -228]] },
  { name: "Tar Lane", cls: "lane", points: [[-109, -228], [-49, -228]] },
  { name: "Ballast Lane", cls: "lane", points: [[9, -308], [69, -308]] },
  { name: "Purser's Lane", cls: "lane", points: [[187, -296], [127, -296]] },
  { name: "Button Lane", cls: "lane", points: [[-140, 30], [-140, -46]] },
  { name: "Goods Lane", cls: "lane", points: [[-50, 354], [-50, 424]] },
  { name: "Gull Lane", cls: "lane", points: [[127, -265], [187, -265]] },
  // The Thumb.
  { name: "Thumb Ring", cls: "street", points: [[300, -4], [328, -50], [368, -100], [390, -78], [388, -30], [368, 32], [330, 52], [300, -4]] },
  { name: "Carousel Walk", cls: "lane", points: [[328, -50], [388, -30]] },
]; // prettier-ignore

/** Land, clockwise from its north-west. */
const FINGERS: readonly P2[] = [[-242, -78], [-242, -268], [-226, -284], [-168, -284], [-152, -268], [-152, -114], [-124, -114], [-124, -333], [-108, -349], [-50, -349], [-34, -333], [-34, -114], [-6, -114], [-6, -373], [10, -389], [68, -389], [84, -373], [84, -114], [112, -114], [112, -323], [128, -339], [186, -339], [202, -323], [202, -78]]; // prettier-ignore
export const LAND: readonly (readonly P2[])[] = [
  [[-246, -62], [240, -62], [246, -20], [247, 20], [251, 70], [241, 148], [214, 222], [199, 254], [181, 292], [140, 340], [122, 366], [170, 430], [210, 512], [-230, 512], [-180, 430], [-122, 366], [-146, 330], [-192, 266], [-228, 194], [-247, 114], [-249, 38]],
  FINGERS.map(spread),
  [[284, -22], [314, -74], [352, -122], [376, -140], [404, -138], [414, -106], [408, -24], [386, 44], [340, 74], [316, 62], [290, 14]],
]; // prettier-ignore
export const THUMB_BRIDGE: P2 = [266, -1];

export type PlaceKind = "home" | "spray" | "wash" | "coat" | "police" | "hall" | "garage" | "phone" | "rank" | "dock" | "sight" | "door"; // prettier-ignore
export interface PlaceSpec {
  id: string;
  name: string;
  kind: PlaceKind;
  /** Where about, on the side of the street on which it is to stand. Not spread yet. */
  at: P2;
  /** Along the street, deep, high. None: nothing is built. */
  size?: readonly [number, number, number];
}
// prettier-ignore
export const PLACES: readonly PlaceSpec[] = [
  { id: "studio", name: "The Studio", kind: "home", at: [-125, 58], size: [18, 15, 9] },
  { id: "station", name: "Police Station", kind: "police", at: [-65, 34], size: [22, 14, 12] },
  { id: "spray-ring", name: "Lack & Sons, sprayers", kind: "spray", at: [-93, -150], size: [13, 12, 5] },
  { id: "spray-copper", name: "Copper Street Coachworks", kind: "spray", at: [105, 14], size: [13, 12, 5] },
  { id: "spray-moon", name: "Moonside Motors", kind: "spray", at: [-182, 140], size: [13, 12, 5] },
  { id: "spray-cuff", name: "The Third Coat", kind: "spray", at: [28, 300], size: [13, 12, 5] },
  { id: "spray-thumb", name: "Merry-Go-Round Repaints", kind: "spray", at: [352, -8], size: [13, 12, 5] },
  { id: "wash-lantern", name: "Lantern Street Car Wash", kind: "wash", at: [-154, 4], size: [12, 13, 5] },
  { id: "wash-pointer", name: "Tidal Car Wash", kind: "wash", at: [143, -165], size: [12, 13, 5] },
  { id: "coat-tailor", name: "Selvedge, tailor", kind: "coat", at: [-122, 0], size: [10, 11, 10] },
  { id: "coat-wash", name: "Launderette", kind: "coat", at: [-33, 250], size: [10, 11, 8] },
  { id: "coat-mission", name: "Seamen's Mission", kind: "coat", at: [25, -150], size: [12, 11, 9] },
  { id: "coat-theatre", name: "Stage Door", kind: "coat", at: [60, 84], size: [9, 11, 12] },
  { id: "coat-fair", name: "Fair Lost and Found", kind: "coat", at: [370, -62], size: [10, 9, 5] },
  { id: "hall", name: "Fish Market", kind: "hall", at: [-197, -140], size: [38, 26, 9] },
  { id: "garage", name: "Central Garage", kind: "garage", at: [-22, 34], size: [24, 26, 13] },
  { id: "rank", name: "Taxi rank, Crook Place", kind: "rank", at: [140, 4] },
  { id: "dock", name: "Long Quay, the crane", kind: "dock", at: [39, -342], size: [26, 22, 0] },
  { id: "theatre", name: "Theatre Royal", kind: "sight", at: [28, 90], size: [24, 26, 17] },
  { id: "paper", name: "The Palmouth Palm", kind: "sight", at: [-62, 138], size: [22, 16, 24] },
  { id: "hotel", name: "Grand Hotel", kind: "sight", at: [120, -24], size: [34, 16, 24] },
  { id: "townhall", name: "Town Hall", kind: "sight", at: [-14, -24], size: [32, 22, 16] },
  { id: "museum", name: "Museum of the Hand", kind: "sight", at: [-138, 80], size: [30, 20, 12] },
  { id: "customs", name: "Custom House", kind: "sight", at: [157, -232], size: [30, 22, 14] },
  { id: "firehouse", name: "Fire Station", kind: "sight", at: [66, 118], size: [18, 14, 9] },
  { id: "dairy", name: "Dairy", kind: "sight", at: [-84, 254], size: [20, 14, 8] },
  { id: "depot", name: "Tram Depot", kind: "sight", at: [-193, 62], size: [26, 24, 9] },
  { id: "railway", name: "Cuff Station", kind: "sight", at: [22, 372], size: [56, 18, 13] },
  { id: "observatory", name: "Observatory", kind: "sight", at: [-128, 192], size: [16, 16, 9] },
  { id: "villa", name: "Alderman Grout's villa", kind: "sight", at: [182, 134], size: [18, 14, 8] },
  { id: "school", name: "School of Drawing", kind: "sight", at: [24, 250], size: [26, 14, 11] },
  { id: "works", name: "Grey & Sons", kind: "sight", at: [30, -232], size: [30, 20, 12] },
  { id: "lighthouse", name: "Lighthouse", kind: "sight", at: [388, -112], size: [9, 9, 0] },
  { id: "wheel", name: "The Big Wheel", kind: "sight", at: [352, -48], size: [22, 10, 0] },
  { id: "liner", name: "Passenger pier", kind: "door", at: [196, -250] },
  { id: "netloft", name: "The net loft", kind: "door", at: [-215, -205] },
  { id: "tip", name: "End of Long Quay", kind: "door", at: [39, -383] },
  { id: "belvedere", name: "The Belvedere", kind: "door", at: [146, 142] },
  { id: "wharf", name: "Strand Wharf", kind: "door", at: [240, 96] },
  { id: "gate", name: "The Cuff Gate", kind: "door", at: [-72, 362] },
  { id: "pondside", name: "Moon Pond", kind: "door", at: [-146, 262] },
  { id: "bakery", name: "Bakery, Collar Street", kind: "door", at: [-70, 284] },
  { id: "pier", name: "Thumb landing", kind: "door", at: [318, 58] },
  { id: "p-lines", name: "Phone, Head Line", kind: "phone", at: [-22, 90] },
  { id: "p-heart", name: "Phone, Heart Line", kind: "phone", at: [-142, 38] },
  { id: "p-crook", name: "Phone, Crook Place", kind: "phone", at: [148, 22] },
  { id: "p-little", name: "Phone, Little Quay", kind: "phone", at: [-175, -205] },
  { id: "p-ring", name: "Phone, Ring Quay", kind: "phone", at: [-57, -205] },
  { id: "p-long", name: "Phone, Long Quay", kind: "phone", at: [61, -240] },
  { id: "p-pointer", name: "Phone, Pointer Quay", kind: "phone", at: [135, -280] },
  { id: "p-mount", name: "Phone, Vesper Road", kind: "phone", at: [150, 100] },
  { id: "p-moon", name: "Phone, Station Street", kind: "phone", at: [-125, 218] },
  { id: "p-cuff", name: "Phone, Cuff Road", kind: "phone", at: [60, 344] },
  { id: "p-fate", name: "Phone, Fate Line", kind: "phone", at: [10, 205] },
  { id: "p-thumb", name: "Phone, the fair", kind: "phone", at: [380, 10] },
];
/** Faded pictures on the ground of yards and quays. */
// prettier-ignore
export const MURALS: readonly { name: string; at: P2 }[] = [
  { name: "The Herring King", at: [-197, -248] },
  { name: "Two Swans, One Hat", at: [-79, -300] },
  { name: "Wind from the West", at: [39, -112] },
  { name: "The Long Goodbye", at: [157, -311] },
  { name: "Lemon Season", at: [-200, 10] },
  { name: "A Cat Considers", at: [-80, 60] },
  { name: "Rain on Tuesday", at: [48, 20] },
  { name: "The Accordionist", at: [-75, 180] },
  { name: "Vesper", at: [176, 180] },
  { name: "Moon with Pears", at: [-128, 282] },
  { name: "Departure 9:14", at: [20, 325] },
  { name: "Merry-Go-Round", at: [345, 18] },
];
/** Boards to leave the ground from: where, and which way in degrees from east, clockwise. Along streets. */
// prettier-ignore
export const RAMPS: readonly { name: string; at: P2; yaw: number }[] = [
  { name: "Little Hop", at: [-159, -228], yaw: 0 },
  { name: "Ring to Long", at: [-41, -228], yaw: 0 },
  { name: "Long Shot", at: [77, -308], yaw: 0 },
  { name: "Pointer's Reach", at: [119, -296], yaw: 180 },
  { name: "Over the Canal", at: [-140, -57], yaw: -90 },
  { name: "Departure", at: [-50, 388], yaw: 90 },
];
/** Left open between the houses: a park with a pond, a square, the fairground. */
export const OPEN: readonly { name: string; park: boolean; shape: readonly P2[] }[] = [
  {
    name: "Moon Park",
    park: true,
    shape: [
      [-153, 236],
      [-101, 229],
      [-99, 290],
      [-144, 290],
    ],
  },
  {
    name: "Lines Square",
    park: false,
    shape: [
      [28, 6],
      [84, 2],
      [82, 36],
      [50, 54],
      [28, 38],
    ],
  },
  {
    name: "Fairground",
    park: true,
    shape: [
      [322, -36],
      [380, -24],
      [364, 26],
      [332, 42],
      [308, -4],
    ],
  },
];
export const POND = { x: -124, z: 262, r: 11 } as const;
/** Hills: middle, radii, height. */
export const HILLS: readonly (readonly [number, number, number, number, number])[] = [
  [164, 146, 68, 104, 14],
  [-134, 262, 64, 70, 6],
  [360, -40, 60, 90, 4],
];
