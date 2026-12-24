/** The browser side of crates/wayleave: commands in, tables out. The same numbers as in `draw.rs` and `command.rs`. */
export const ABI = 709;

/** Half the side of the world and of the part to build on, metres; a chunk's side; chunks a side of the world. */
export const WORLD = 4096;
export const PLAY = 2048;
export const CHUNK = 256;
export const CHUNKS = 32;
export const LAND_SIDE = 1025;
export const COVER_SIDE = 2049;
/** Of `City.flow`. */
export const FLOW_SIDE = 257;
export const FLOW_UNIT = 1 / 32;
/** Metres of a plot. */
export const PLOT = 8;

export const Zone = { none: 0, houses: 1, flats: 2, shops: 3, offices: 4, industry: 5 } as const;
export const RoadKind = {
  street: 0,
  avenue: 1,
  highway: 2,
  lane: 3,
  trees: 4,
  boulevard: 5,
  oneWay: 6,
  path: 7,
  railway: 8,
  tramStreet: 9,
  ramp: 10,
} as const;
/** `KINDS` of roads.rs, metres from kerb to kerb. */
export const ROAD_WIDTHS = [9, 17, 21, 6, 12, 24, 7, 4, 9, 11, 7] as const;
/** How a piece of road lies, and what carries a bridge: `form` and `style` of roads.rs. */
export const Form = { ground: 0, bridge: 1, tunnel: 2 } as const;
export const Span = { beam: 0, arch: 1, cable: 2 } as const;
/** Bits of `wish` (`ways::wish`): no snapping; the places are the way of a hand; over or under whatever is in the way. */
export const Wish = { free: 1, hand: 2, over: 4, under: 8 } as const;
/** `Junction` of junctions.rs. */
export const Junction = {
  end: 0,
  bend: 1,
  equal: 2,
  major: 3,
  lights: 4,
  round: 5,
  merge: 6,
  stop: 7,
} as const;
/** `Rule` of junctions.rs, for the command `priority`. */
export const Priority = { auto: 0, major: 1, lights: 2, stop: 3 } as const;
/** `CATALOG` of buildings.rs. */
export const ITEMS = [
  "wind-turbine",
  "water-tower",
  "small-park",
  "primary-school",
  "gas-plant",
  "coal-plant",
  "solar-field",
  "battery-hall",
  "pump-station",
  "sewage-works",
  "recycling-yard",
  "landfill",
  "incinerator",
  "clinic",
  "hospital",
  "fire-house",
  "fire-station",
  "police-post",
  "police-station",
  "high-school",
  "university",
  "library",
  "playground",
  "square",
  "big-park",
  "sports-ground",
  "pool",
  "stadium",
  "town-hall",
  "court",
  "museum",
  "theatre",
  "market-hall",
  "bus-depot",
  "tram-depot",
  "railway-station",
  "harbour",
  "heating-plant",
  "weather-station",
  "observatory",
] as const;

/** `Kind` of maps.rs. */
export const FINDS = [
  "coal",
  "ore",
  "clay",
  "old wood",
  "rock",
  "view",
  "beach",
  "meadow",
  "ford",
  "haven",
] as const;
/** Maps by number, from 1: ten of the scenarios, then those for free play. */
export const MAPS = [
  { name: "Larkmeadow", land: "A slow river in wide meadows, a wooded hill, the sea far off." },
  { name: "Ferrydown", land: "A river winds between two flat banks, and is narrow only twice." },
  { name: "Reedmoor", land: "A wooded valley with a dammed lake, open to the south." },
  {
    name: "Withy Bend",
    land: "A river bend in a low plain that floods every spring, and one dry hill.",
  },
  { name: "Skerrow", land: "An island in open water: a windy back, a sheltered harbour." },
  {
    name: "Port Linden",
    land: "A crescent beach between two headlands, hills like the tiers of a theatre.",
  },
  { name: "Brasswick", land: "A basin with mountains all around and one narrow gate." },
  { name: "Nether Pell", land: "Land won from the sea, flat as a table, with straight canals." },
  { name: "Kaldersund", land: "Bare northern hills around a deep bay full of skerries." },
  { name: "Concord", land: "A great plain, a broad border river, one hill." },
  { name: "Hollow Gorge", land: "High flat land that a river has cut in two." },
  { name: "Twin Holm", land: "Two islands with a strait between them." },
  { name: "Fingerwater", land: "Five arms of a river, reeds between them, dunes along the sea." },
  { name: "Cauldron Mere", land: "The floor of an old volcano around a round lake." },
  { name: "Skarrow Fjord", land: "An arm of the sea between walls of rock." },
] as const;
/** `How` of command.rs. */
export const Shape = { raise: 0, lower: 1, level: 2, slope: 3 } as const;

/** `Service` of buildings.rs: what a city needs. Budgets have one more: the roads, 14. */
export const Supply = {
  power: 0,
  water: 1,
  sewage: 2,
  waste: 3,
  heat: 4,
  fire: 5,
  police: 6,
  health: 7,
  school: 8,
  high: 9,
  university: 10,
  leisure: 11,
  culture: 12,
  transit: 13,
} as const;
export const SERVICES = 14;
export const ROADS = SERVICES;
/** `Reason` of needs.rs: why a building is content or not, why people left, what a wish is made of. */
export const Reason = {
  none: 0,
  power: 1,
  water: 2,
  sewage: 3,
  waste: 4,
  heat: 5,
  fire: 6,
  crime: 7,
  health: 8,
  school: 9,
  high: 10,
  university: 11,
  leisure: 12,
  culture: 13,
  transit: 14,
  smoke: 15,
  noise: 16,
  place: 17,
  tax: 18,
  work: 19,
  way: 20,
  shops: 21,
  hands: 22,
  heads: 23,
  customers: 24,
  trade: 25,
  policies: 26,
  flood: 27,
  burning: 28,
  ministry: 29,
  empty: 30,
  jobs: 31,
  settlers: 32,
  mood: 33,
} as const;
/** `Code` of news.rs, which also says what `n` and `about` of each are. */
export const News = {
  dark: 1,
  dry: 2,
  cold: 3,
  sewage: 4,
  waste: 5,
  fire: 6,
  fireOut: 7,
  burnt: 8,
  crime: 9,
  sick: 10,
  schoolFull: 11,
  highFull: 12,
  noSchool: 13,
  noPark: 14,
  smoke: 15,
  noise: 16,
  milestone: 17,
  left: 18,
  came: 19,
  broke: 20,
  ministry: 21,
  storm: 22,
  heat: 23,
  flood: 24,
  floodOver: 25,
  idle: 26,
  hands: 27,
  level: 28,
  needHomes: 29,
  needShops: 30,
  needWork: 31,
  trade: 32,
  loanPaid: 33,
  rich: 34,
  taxHigh: 35,
  noFire: 36,
} as const;
/** `POLICIES` of policies.rs, by number. */
export const POLICIES = [
  "free-buses",
  "smoke-filters",
  "sorted-waste",
  "quiet-nights",
  "tree-rows",
  "thick-walls",
  "small-trade",
  "tech-park",
  "school-meals",
  "evening-classes",
  "smoke-alarms",
  "street-watch",
  "car-free-centre",
  "lorry-ban",
  "water-meters",
  "street-parties",
  "visitors-tax",
  "green-roofs",
  "free-museums",
  "tall-houses",
] as const;
/** Data views, see `view` in draw.rs. */
export const View = {
  power: 0,
  water: 1,
  waste: 2,
  value: 3,
  happy: 4,
  air: 5,
  noise: 6,
  fire: 7,
  police: 8,
  health: 9,
  education: 10,
  leisure: 11,
  transit: 12,
  traffic: 13,
  density: 14,
  level: 15,
} as const;
/** Squares a side of a data view, 16 m each. */
export const VIEW_SIDE = 256;

/** Offsets into `City.stats`. */
export const Stat = {
  money: 0,
  income: 1,
  expenses: 2,
  people: 3,
  jobs: 4,
  day: 5,
  speed: 6,
  /** Of houses, then the other zones: -1..1. */
  wish: 7,
  tax: 12,
  roads: 17,
  land: 18,
  /** 0..100. */
  happy: 19,
  /** Percent of those who could work. */
  idle: 20,
  debt: 21,
  /** People at home without power. */
  dark: 22,
  /** How much news there has ever been: ask with `news` when it rises. */
  news: 23,
  /** Metres the water stands over its usual level: a flood, see `flood`. */
  water: 24,
} as const;
const STATS = 25;

export const Fault = {
  none: 0,
  unknown: 1,
  short: 2,
  outside: 3,
  water: 4,
  steep: 5,
  occupied: 6,
  money: 7,
  noRoad: 8,
  nothing: 9,
  locked: 10,
  council: 11,
  /** Two roads in too small an angle, or a bend too tight to drive. */
  sharp: 12,
  credit: 13,
} as const;
export type FaultCode = (typeof Fault)[keyof typeof Fault];

export type Point = readonly [x: number, z: number];
export type Command =
  | { do: "road"; kind: number; curve: readonly [Point, Point, Point] }
  /** Start, middle, end; more curves: middle and end again. Two places: straight. With `Wish.hand` the places a hand went through, up to 256. */
  | { do: "path"; kind: number; wish?: number; places: readonly Point[] }
  /** A rectangle of streets from corner to corner, turned by `turn` radians, with blocks of about `size` metres along and across. */
  | {
      do: "grid";
      kind: number;
      wish?: number;
      from: Point;
      to: Point;
      turn: number;
      size: Point;
    }
  /** The road at a place becomes another kind. */
  | { do: "upgrade"; kind: number; at: Point }
  /** Where roads meet: a roundabout. */
  | { do: "circle"; at: Point; radius: number }
  /** Who goes first where roads meet: see `Priority`. */
  | { do: "priority"; at: Point; rule: number }
  /** Takes the last deed back: up to 30, less than a month old. */
  | { do: "undo" }
  | { do: "zone"; zone: number; radius: number; places: readonly Point[] }
  | { do: "place"; item: number; at: Point }
  | { do: "remove"; at: Point }
  | { do: "tax"; zone: number; percent: number }
  | { do: "speed"; speed: number }
  /** `of`: a `Supply` or `ROADS`; 50 to 150 percent. */
  | { do: "budget"; of: number; percent: number }
  /** `number`: place in `POLICIES`. */
  | { do: "policy"; number: number; on: boolean }
  /** `size`: place in `facts().loans`. */
  | { do: "borrow"; size: number }
  /** `loan`: place in `books().loans`. */
  | { do: "repay"; loan: number }
  /** Fires, storms, heat waves and floods that no scenario asks for. */
  | { do: "trouble"; on: boolean }
  /** Buses and trams (`Service`). `line`: an old one to change, none for a new one. No vehicles: it goes. No stops: they stay. */
  | {
      do: "line";
      line?: number;
      kind: number;
      vehicles: number;
      fare: number;
      stops: readonly Point[];
    }
  | { do: "answer"; question: number; answer: number }
  /** Scenario 0 is free play on `map`, `rich` without money worries. Everything there was is gone. */
  | { do: "begin"; scenario: number; map?: number; rich?: boolean }
  /** `how`: see `Shape`. `radius` of the brush; `metres`: how much up or down, for raise and lower. At most 64 places. */
  | { do: "shape"; how: number; radius: number; metres: number; stroke: readonly Point[] };

/** What a query left: valid until the next call of any kind. */
export interface Answer {
  words: Uint32Array;
  floats: Float32Array;
}
export interface Preview extends Answer {
  fault: FaultCode;
}
/** Words of an entry, and offsets in it. `f`: read it from `floats`. */
export const Road = { words: 10, id: 0, kind: 1, curveF: 2, lengthF: 8, loadF: 9 } as const;
/** Roads as they lie, see `Laid` of `City.laid()`. */
export const LaidRoad = {
  words: 14,
  id: 0,
  /** kind | `Form` << 8 | `Span` << 16 | part of a roundabout << 24 */
  look: 1,
  /** Nodes at its start and end. */
  from: 2,
  to: 3,
  curveF: 4,
  /** Of start, middle, end of the curve, over the water. On the ground the land says how high it lies. */
  heightsF: 10,
  lengthF: 13,
} as const;
export const LaidNode = {
  words: 7,
  id: 0,
  /** `Junction` | arms << 8 | the world outside << 16 */
  look: 1,
  xF: 2,
  zF: 3,
  yF: 4,
  /** The two roads that go first, 0xffffffff: none. */
  first: 5,
} as const;
/** What a preview of a command that makes roads leaves (`draft` of draw.rs), also when it cannot be done. */
export const Draft = {
  words: 19,
  costF: 0,
  /** The first curve as a whole, after snapping. */
  curveF: 1,
  roadF: 7,
  /** Bridges and tunnels. */
  builtF: 8,
  earthF: 9,
  tornF: 10,
  /** Where the trouble is, when it has a place. */
  troubleF: 11,
  /** Plots that would open, that would close. */
  opened: 13,
  closed: 14,
  /** How many of each follow, in this order. */
  pieces: 15,
  guides: 16,
  houses: 17,
  plots: 18,
} as const;
/** `look` as in `LaidRoad`. */
export const DraftPiece = { words: 11, look: 0, curveF: 1, heightsF: 7, lengthF: 10 } as const;
export const DraftGuide = { words: 6, hint: 0, valueF: 1, fromF: 2, toF: 4 } as const;
export const DraftPlot = { words: 3, xF: 0, zF: 1, bearingF: 2 } as const;
/** What a shape has followed, and what the value of the guide says: metres moved, but degrees, metres long, plots between. */
export const Hint = { end: 0, road: 1, middle: 2, angle: 3, length: 4, beside: 5 } as const;
export const Building = {
  words: 12,
  id: 0,
  xF: 1,
  yF: 2,
  zF: 3,
  backF: 4,
  /** wide | deep << 8 | item << 16 | zone << 24 */
  size: 6,
  /** level | floors << 8 | seed << 16 */
  look: 7,
  builtF: 8,
  people: 9,
  road: 10,
  /** `Lacks` as bits | mood (0..100) << 8 */
  state: 11,
} as const;
export const Lacks = {
  power: 1,
  water: 2,
  /** Homes that nobody lives in. */
  people: 4,
  burning: 8,
  ruin: 16,
  flooded: 32,
  heat: 64,
} as const;
/** `Traffic::words`. The slices of a day: `SLICE_HOURS`. */
export const Traffic = {
  words: 17,
  road: 0,
  /** At the start | at the end << 8: 0 free, 1 the larger road goes first, 2 lights. */
  crossings: 1,
  /** Vehicles an hour, by slice: along the road, then 4 back. */
  flowF: 2,
  /** Metres a second, bytes of 1/4 by slice: along, then back. */
  speeds: 10,
  /** Bytes of 1/255: lorries along, back, buses along, back. */
  shares: 12,
  /** A day, both ways. */
  footF: 13,
  cyclesF: 14,
  /** Seconds, 0 unknown. */
  workF: 15,
  restF: 16,
} as const;
/** Morning, midday, evening, night: hours of each. */
export const SLICE_HOURS = [3, 7, 4, 10] as const;
/** `Traffic::who`: trips across a road. */
export const Trip = { words: 5, dailyF: 0, fromF: 1, toF: 3 } as const;
export const Habit = { minutesF: 0, ridersF: 1, carsF: 2 } as const;
export const Service = { bus: 0, tram: 1 } as const;
/** `Fleet::words`: a tram has an entry for each section, from its nose on. */
export const Vehicle = {
  words: 8,
  /** line << 16 | vehicle << 8 | section, or 1 << 31 | number: the same as long as it is there. */
  id: 0,
  /** `VehicleKind` | urgent << 8 | stands << 9 | sections << 16 | section << 24 */
  look: 1,
  placeF: 2,
  /** Radians from +x towards +z. */
  headingF: 5,
  speedF: 6,
  /** Of buses and trams, see `Line.fullF`. */
  fullF: 7,
} as const;
export const VehicleKind = {
  bus: 0,
  tram: 1,
  fire: 2,
  ambulance: 3,
  police: 4,
  refuse: 5,
  plough: 6,
} as const;
/** `Transit::words`: the head, then count of stops and each (place, riders a day after it), then count of points of its way and each. */
export const Line = {
  id: 0,
  /** kind | vehicles << 8 | ring << 16 | broken << 17 */
  look: 1,
  fareF: 2,
  ridersF: 3,
  /** Above 1 people are left standing. */
  fullF: 4,
  /** Seconds between two vehicles, and for the whole way. */
  headwayF: 5,
  roundF: 6,
  stops: 7,
} as const;
export const Plot = { words: 4, xF: 0, zF: 1, zone: 2, bearingF: 3 } as const;

/** The scenario (`Measure` and `words` of scenario.rs): the head, then the rules, the goals, the news. */
export const Tale = {
  number: 0,
  /** 0 it goes on; 1 over without a medal, 2 to 4 with bronze to gold; from 5 it was lost in a way of its own. */
  ended: 1,
  medal: 2,
  day: 3,
  /** 0 without end. */
  days: 4,
  step: 5,
  steps: 6,
  stepPlaceF: 7,
  stepRadiusF: 9,
  /** measure | about << 8 */
  stepMeasure: 10,
  stepNowF: 11,
  stepWantF: 12,
  /** 1 + its number, 0 none. */
  question: 13,
  questionUntil: 14,
  answers: 15,
  pricesF: 16,
  /** Bits 0 to 7 roads, 8 to 15 zones, 16 taxes, 17 loans, 18 policies. */
  locks: 19,
  lockedItems: 20,
  goals: 22,
  news: 23,
  rulesF: 24,
} as const;
export const RULES = 17;
/** `Rule` of scenario.rs, offsets after `Tale.rulesF`. */
export const Rule = {
  taxes: 0,
  upkeep: 1,
  prices: 2,
  houses: 3,
  flats: 4,
  shops: 5,
  offices: 6,
  industry: 7,
  monthly: 8,
  purse: 9,
  water: 10,
  snow: 11,
  power: 12,
  transit: 13,
  wind: 14,
  smoke: 15,
  heat: 16,
} as const;
/** The goals begin after the rules. */
export const Goal = {
  words: 12,
  /** measure | about << 8 | at most << 16 | only the last day counts << 17 */
  measure: 0,
  nowF: 1,
  wantF: 2,
  medal: 5,
  held: 6,
  hold: 7,
  /** Last day for the next medal, 0 any. */
  by: 8,
  placeF: 9,
  radiusF: 11,
} as const;
/** What a scenario has. After it: answers of each question, then for each event whether it is quiet. */
export const Kit = {
  map: 0,
  month: 1,
  moneyF: 2,
  days: 3,
  steps: 4,
  goals: 5,
  places: 6,
  /** Endings beyond the four with and without a medal. */
  lost: 7,
  events: 8,
  questions: 9,
  answers: 10,
} as const;
/** After the goals, oldest first. */
export const Said = { words: 4, event: 0, day: 1, placeF: 2 } as const;
export const Measure = {
  days: 0,
  people: 1,
  jobs: 2,
  money: 3,
  surplus: 4,
  idle: 5,
  peopleIn: 6,
  standIn: 7,
  things: 8,
  grown: 9,
  zoned: 10,
  road: 11,
  tally: 12,
  tax: 13,
  happy: 14,
  air: 15,
  commute: 16,
  clean: 17,
  dark: 18,
  cold: 19,
  schooled: 20,
  wet: 21,
  riders: 22,
} as const;

export interface Place {
  /** Where it blows to on most days, metres a second. */
  wind: Point;
  finds: { kind: (typeof FINDS)[number]; at: Point; radius: number }[];
  /** From the rim of the world to the part to build on; empty: none. Outside of it they are only a picture. */
  highway: Point[];
  railway: Point[];
  /** Heights of the hills beyond the map, metres, every 45 degrees clockwise from north; snow lies above `snow`. */
  horizon: number[];
  snow: number;
}

/** `points`: how much a reason adds to the mood, which begins at 52. `reason`: see `Reason`. */
export interface Why {
  reason: number;
  points: number;
}
export interface About {
  id: number;
  item: number;
  zone: number;
  level: number;
  /** Bits of `Lacks`. */
  state: number;
  mood: number;
  people: number;
  room: number;
  workers: number;
  jobs: number;
  /** Children, young, grown, old. */
  ages: number[];
  /** Of the grown: went to high school, to university. */
  high: number;
  learned: number;
  /** 0..255. */
  value: number;
  smoke: number;
  noise: number;
  crime: number;
  minutesToWork: number;
  minutesToShops: number;
  /** What the next level asks for: mood, worth of the land (0..255), percent schooled in the city. */
  next: { mood: number; value: number; schooled: number };
  /** A thing of the catalogue: who comes, for how many it is enough, coins a month. */
  used: number;
  gives: number;
  upkeep: number;
  x: number;
  z: number;
  /** The weightiest first. */
  why: Why[];
}
export interface NewsLine {
  number: number;
  /** See `News`. */
  code: number;
  about: number;
  day: number;
  at: Point | null;
  n: number;
}
/** Houses, flats, shops, offices, industry, trade, visitors, policies that earn. */
export const INCOME = 8;
/** Services, roads, loans, policies. */
export const EXPENSES = SERVICES + 3;
export interface Books {
  last: { income: number[]; expenses: number[] };
  /** What a month would bring as things stand. */
  now: { income: number[]; expenses: number[] };
  /** Factors, 1 is usual: services, roads. */
  budget: number[];
  policies: boolean[];
  /** Months that the ministry stays, months in a row without money. */
  ministry: number;
  red: number;
  loans: { left: number; rate: number }[];
}
/** Offsets into `society()`, see `state_of` in draw.rs. */
export const Society = {
  happy: 0,
  air: 1,
  schooled: 2,
  learned: 3,
  crime: 4,
  value: 5,
  idle: 6,
  dark: 7,
  dry: 8,
  cold: 9,
  clean: 10,
  commute: 11,
  ages: 12,
  /** By schooling: none, high school, university. */
  hands: 16,
  jobs: 19,
  fill: 22,
  shops: 25,
  customers: 26,
  trade: 27,
  room: 28,
  came: 29,
  born: 30,
  died: 31,
  left: 32,
  charge: 33,
  store: 34,
  heat: 35,
  flood: 36,
  /** By zone, three times: reason, share of the wish. */
  wishes: 37,
  /** By service: need, made, got, how much it is expected (0..1). */
  services: 67,
} as const;
/** Columns of `past()`, a row for each month. */
export const Past = {
  words: 14,
  money: 0,
  income: 1,
  expenses: 2,
  people: 3,
  jobs: 4,
  happy: 5,
  idle: 6,
  air: 7,
  crime: 8,
  value: 9,
  schooled: 10,
  powerNeed: 11,
  powerMade: 12,
  clean: 13,
} as const;
export interface Facts {
  items: {
    cost: number;
    upkeep: number;
    jobs: number;
    /** `Supply`, or -1. */
    service: number;
    gives: number;
    /** Metres along streets, 0 as far as the roads go. */
    reach: number;
    smoke: number;
    din: number;
    lift: number;
  }[];
  /** Coins a month for each person; what homes, flats, shops, offices, industry think of it. */
  policies: { cost: number; moods: number[] }[];
  loans: { coins: number; months: number; interest: number }[];
}

interface Exports {
  memory: WebAssembly.Memory;
  abi(): number;
  found(map: number): void;
  step(): void;
  stats(): number;
  inbox(words: number): number;
  act(): number;
  preview(): number;
  query(kind: number, a: number): void;
  out(): number;
  out_len(): number;
  heights(): number;
  cover(): number;
  versions(): number;
  height(x: number, z: number): number;
  save(): number;
  load(bytes: number): number;
  hash(): number;
}

/** The words of a command, as `Command::from_words` reads them. */
export function encode(command: Command): Uint32Array {
  const bits = new Float32Array(1);
  const word = new Uint32Array(bits.buffer);
  const f = (v: number): number => {
    bits[0] = v;
    return word[0]!;
  };
  const places = (points: readonly Point[]) => points.flatMap(([x, z]) => [f(x), f(z)]);
  switch (command.do) {
    case "road":
      return Uint32Array.from([1, command.kind, ...places(command.curve)]);
    case "path":
      return Uint32Array.from([17, command.kind, command.wish ?? 0, ...places(command.places)]);
    case "grid": {
      const { kind, wish = 0, from, to, turn, size } = command;
      return Uint32Array.from([8, kind, wish, ...places([from, to]), f(turn), ...places([size])]);
    }
    case "upgrade":
      return Uint32Array.from([9, command.kind, ...places([command.at])]);
    case "circle":
      return Uint32Array.from([18, ...places([command.at]), f(command.radius)]);
    case "priority":
      return Uint32Array.from([19, ...places([command.at]), command.rule]);
    case "undo":
      return Uint32Array.from([7]);
    case "zone":
      return Uint32Array.from([2, command.zone, f(command.radius), ...places(command.places)]);
    case "place":
      return Uint32Array.from([3, command.item, ...places([command.at])]);
    case "remove":
      return Uint32Array.from([4, ...places([command.at])]);
    case "tax":
      return Uint32Array.from([5, command.zone, f(command.percent)]);
    case "speed":
      return Uint32Array.from([6, command.speed]);
    case "line": {
      const { line, kind, vehicles, fare, stops } = command;
      const id = line === undefined ? 0 : line + 1;
      return Uint32Array.from([13, id, kind, vehicles, f(fare), ...places(stops)]);
    }
    case "budget":
      return Uint32Array.from([10, command.of, f(command.percent)]);
    case "policy":
      return Uint32Array.from([11, command.number, Number(command.on)]);
    case "borrow":
      return Uint32Array.from([12, 0, command.size]);
    case "repay":
      return Uint32Array.from([12, 1, command.loan]);
    case "trouble":
      return Uint32Array.from([20, Number(command.on)]);
    case "answer":
      return Uint32Array.from([15, command.question, command.answer]);
    case "begin":
      return Uint32Array.from([16, command.scenario, command.map ?? 1, Number(command.rich)]);
    case "shape": {
      const { how, radius, metres, stroke } = command;
      return Uint32Array.from([14, how, f(radius), f(metres), ...places(stroke)]);
    }
  }
}

/** The middle of the curve from `a` to `b` that goes through `p`, for `path`. */
export const through = (a: Point, p: Point, b: Point): Point => [
  2 * p[0] - (a[0] + b[0]) / 2,
  2 * p[1] - (a[1] + b[1]) / 2,
];

export type City = ReturnType<typeof open>;

function open(x: Exports) {
  if (x.abi() !== ABI) throw new Error("The sim is of another version. Build it again.");
  const answer = (): Answer => {
    const [at, length] = [x.out(), x.out_len()];
    const { buffer } = x.memory;
    return {
      words: new Uint32Array(buffer, at, length),
      floats: new Float32Array(buffer, at, length),
    };
  };
  const send = (command: Command): void => {
    const words = encode(command);
    const at = x.inbox(words.length);
    new Uint32Array(x.memory.buffer, at, words.length).set(words);
  };
  const ask = (kind: number, a = 0): Answer => {
    x.query(kind, a);
    return answer();
  };
  // The memory moves when it grows: views are made anew then, and only then.
  let stats = new Float32Array(0);
  let versions = new Uint32Array(0);
  const refresh = (): void => {
    const at = x.stats();
    const { buffer } = x.memory;
    if (stats.buffer === buffer && stats.byteOffset === at) return;
    stats = new Float32Array(buffer, at, STATS);
    versions = new Uint32Array(buffer, x.versions(), CHUNKS * CHUNKS);
  };
  refresh();
  return {
    /** See `Stat`. As of the last `refresh`. Do not keep it. */
    get stats(): Float32Array {
      return stats;
    },
    /** By chunk, row by row from the north west: rises when what stands there changes. Do not keep it. */
    get versions(): Uint32Array {
      return versions;
    },
    refresh,
    step: () => x.step(),
    /** A new city on a map. */
    found(map: number): void {
      x.found(map);
      refresh();
    },
    act(command: Command): FaultCode {
      send(command);
      const fault = x.act() as FaultCode;
      if (command.do === "begin") refresh();
      return fault;
    },
    /** Takes back the last build. */
    undo(): FaultCode {
      const at = x.inbox(1);
      new Uint32Array(x.memory.buffer, at, 1)[0] = 7;
      return x.act() as FaultCode;
    },
    /** What `act` would do, for the picture under the pointer: see `draw::preview`. */
    preview(command: Command): Preview {
      send(command);
      const fault = x.preview() as FaultCode;
      return { fault, ...answer() };
    },
    /** All roads, see `Road`. */
    roads: () => ask(0),
    /** Roads as they lie, bridges and tunnels among them (`LaidRoad`), and where they meet (`LaidNode`). */
    laid(): { roads: Answer; nodes: Answer } {
      const { words, floats } = ask(11);
      const middle = 2 + words[0]! * LaidRoad.words;
      return {
        roads: { words: words.subarray(2, middle), floats: floats.subarray(2, middle) },
        nodes: { words: words.subarray(middle), floats: floats.subarray(middle) },
      };
    },
    /** The buildings of a chunk, see `Building`. */
    buildings: (chunk: number) => ask(1, chunk),
    /** All plots that can be built on, see `Plot`. */
    plots: () => ask(2),
    /** A data view (README): 256 x 256 bytes over the part to build on, row by row from the north west. Empty: not known yet. */
    field: (view: number) => ask(3, view),
    /** Traffic of all roads, see `Traffic`. */
    traffic: () => ask(6),
    /** Who drives on a road, from where to where, see `Trip`. */
    trips: (road: number) => ask(6, 1 + road),
    /** Of the whole city, see `Habit`. */
    habits: () => ask(6, 0xffffffff),
    /** Buses, trams and single vehicles where they are now, see `Vehicle`. */
    vehicles: () => ask(7),
    /** Buses and trams, see `Line`. */
    lines: () => ask(8),
    /** A data view (`View`): `VIEW_SIDE` squares a side, rows from the north west. Valid until the next call. */
    view(which: number): Uint8Array {
      const { words } = ask(3, which);
      return new Uint8Array(words.buffer, words.byteOffset, words.byteLength);
    },
    /** Everything about one building, or null if it is gone. */
    about(id: number): About | null {
      const { words, floats } = ask(4, id);
      if (!words.length) return null;
      const size = words[1]!;
      const why = Array.from({ length: words[28]! }, (_, i) => ({
        reason: words[29 + 2 * i]!,
        points: floats[30 + 2 * i]!,
      }));
      return {
        id: words[0]!,
        item: (size >> 16) & 255,
        zone: size >>> 24,
        level: words[2]! & 255,
        state: words[2]! >>> 8,
        mood: words[3]!,
        people: words[4]!,
        room: words[5]!,
        workers: words[6]!,
        jobs: words[7]!,
        ages: Array.from(words.subarray(8, 12)),
        high: words[12]!,
        learned: words[13]!,
        value: floats[14]!,
        smoke: floats[15]!,
        noise: floats[16]!,
        crime: floats[17]!,
        minutesToWork: words[18]!,
        minutesToShops: words[19]!,
        next: { mood: floats[20]!, value: floats[21]!, schooled: floats[22]! },
        used: floats[23]!,
        gives: floats[24]!,
        upkeep: floats[25]!,
        x: floats[26]!,
        z: floats[27]!,
        why,
      };
    },
    /** What has happened after the news with this number, oldest first. */
    news(after: number): NewsLine[] {
      const { words, floats } = ask(5, after);
      return Array.from({ length: words.length / 7 }, (_, i) => {
        const o = 7 * i;
        return {
          number: words[o]!,
          code: words[o + 1]! & 255,
          about: words[o + 1]! >>> 8,
          day: words[o + 2]!,
          at: words[o + 3] ? ([floats[o + 4]!, floats[o + 5]!] as const) : null,
          n: floats[o + 6]!,
        };
      });
    },
    /** The past, see `Past`; at most forty years. */
    past: () => ask(9),
    books(): Books {
      const { words, floats } = ask(14);
      let at = 0;
      const take = (n: number): number[] => Array.from(floats.subarray(at, (at += n)));
      const month = () => ({ income: take(INCOME), expenses: take(EXPENSES) });
      const [last, now, budget] = [month(), month(), take(SERVICES + 1)];
      const [bits, ministry, red, count] = words.subarray(at, (at += 4)) as unknown as [
        number,
        number,
        number,
        number,
      ];
      const loans = Array.from({ length: count }, () => {
        const [left, rate] = take(2);
        return { left: left!, rate: rate! };
      });
      const policies = POLICIES.map((_, i) => ((bits >>> i) & 1) === 1);
      return { last, now, budget, policies, ministry, red, loans };
    },
    /** The people, their wishes, the services: see `Society`. Valid until the next call. */
    society: (): Float32Array => ask(15).floats,
    /** The buildings that give a service: who comes, and for how many it is enough. */
    posts(service: number): { id: number; used: number; gives: number; x: number; z: number }[] {
      const { words, floats } = ask(16, service);
      return Array.from({ length: words.length / 5 }, (_, i) => ({
        id: words[5 * i]!,
        used: floats[5 * i + 1]!,
        gives: floats[5 * i + 2]!,
        x: floats[5 * i + 3]!,
        z: floats[5 * i + 4]!,
      }));
    },
    /** What never changes: prices, reaches, what policies cost and who hates them. Ask once. */
    facts(): Facts {
      const { words, floats } = ask(17);
      let at = 0;
      const f = (): number => floats[at++]!;
      const list = <T>(of: () => T): T[] => Array.from({ length: words[at++]! }, of);
      const items = list(() => {
        const [cost, upkeep] = [f(), f()];
        const [jobs, service] = [words[at++]!, words[at++]! - 1];
        return {
          cost,
          upkeep,
          jobs,
          service,
          gives: f(),
          reach: f(),
          smoke: f(),
          din: f(),
          lift: f(),
        };
      });
      const policies = list(() => ({ cost: f(), moods: [f(), f(), f(), f(), f()] }));
      const loans = list(() => ({ coins: f(), months: f(), interest: f() }));
      return { items, policies, loans };
    },
    /** How the scenario stands, see `Tale`. */
    tale: () => ask(10),
    /** What a scenario has, for menus, see `Kit`. */
    kit: (scenario: number) => ask(10, 1 + scenario),
    /** Copies: rows along x, heights every 8 m, cover (`Area` of packages/newyork) every 4 m. */
    heights: () => new Float32Array(x.memory.buffer, x.heights(), LAND_SIDE * LAND_SIDE).slice(),
    cover: () => new Uint8Array(x.memory.buffer, x.cover(), COVER_SIDE * COVER_SIDE).slice(),
    /** Writes the land within a box of metres anew into copies of both: after `landSince`. */
    readLand(
      [x0, z0, x1, z1]: readonly [number, number, number, number],
      heights: Float32Array,
      cover: Uint8Array,
    ): void {
      const { buffer } = x.memory;
      const copy = (
        from: Float32Array | Uint8Array,
        to: Float32Array | Uint8Array,
        side: number,
      ) => {
        const at = (v: number, round: (v: number) => number) =>
          Math.min(Math.max(round(((v + WORLD) / (2 * WORLD)) * (side - 1)), 0), side - 1);
        const [i0, i1] = [at(x0, Math.floor), at(x1, Math.ceil)];
        for (let j = at(z0, Math.floor); j <= at(z1, Math.ceil); j++)
          to.set(from.subarray(j * side + i0, j * side + i1 + 1), j * side + i0);
      };
      copy(new Float32Array(buffer, x.heights(), LAND_SIDE ** 2), heights, LAND_SIDE);
      copy(new Uint8Array(buffer, x.cover(), COVER_SIDE ** 2), cover, COVER_SIDE);
    },
    /** What the map says of itself. */
    place(): Place {
      const { words, floats } = ask(12);
      let at = 2;
      const line = (): Point[] =>
        Array.from({ length: words[at++]! }, () => [floats[at++]!, floats[at++]!]);
      const wind: Point = [floats[0]!, floats[1]!];
      const finds = Array.from({ length: words[at++]! }, () => ({
        kind: FINDS[words[at++]!]!,
        at: [floats[at++]!, floats[at++]!] as const,
        radius: floats[at++]!,
      }));
      const [highway, railway] = [line(), line()];
      const horizon = [...floats.subarray(at, at + 8)];
      return { wind, finds, highway, railway, horizon, snow: floats[at + 8]! };
    },
    /** Where the land has changed since `Stat.land` was `version`: least x, z, greatest x, z. Null: nowhere. */
    landSince(version: number): [number, number, number, number] | null {
      const { floats } = ask(13, version);
      return floats.length ? [floats[0]!, floats[1]!, floats[2]!, floats[3]!] : null;
    },
    /** How the rivers flow: `FLOW_SIDE` ** 2 places over the whole land, along x and z, `FLOW_UNIT` m a second. */
    flow(): Int8Array<ArrayBuffer> {
      const { words } = ask(18);
      return new Int8Array(
        words.buffer as ArrayBuffer,
        words.byteOffset,
        2 * FLOW_SIDE ** 2,
      ).slice();
    },
    /** Which heights of the land lie under water while it stands at `Stat.water`, or would at `level`: 255, else 0. Null: no flood. */
    flood(level = 0): Uint8Array<ArrayBuffer> | null {
      const { words } = ask(19, Math.round(level * 100));
      if (!words.length) return null;
      const wet = new Uint8Array(LAND_SIDE ** 2);
      for (let k = 0; k < wet.length; k++)
        if ((words[1 + (k >> 5)]! >>> (k & 31)) & 1) wet[k] = 255;
      return wet;
    },
    height: (px: number, pz: number) => x.height(px, pz),
    save(): Uint8Array<ArrayBuffer> {
      const bytes = x.save();
      return new Uint8Array(x.memory.buffer as ArrayBuffer, x.out(), bytes).slice();
    },
    /** False: these are no city, and nothing has changed. */
    load(bytes: Uint8Array): boolean {
      const at = x.inbox(Math.ceil(bytes.length / 4));
      new Uint8Array(x.memory.buffer).set(bytes, at);
      const done = x.load(bytes.length) === 1;
      refresh();
      return done;
    },
    hash: () => x.hash() >>> 0,
  };
}

export async function loadCity(source: Response | Promise<Response> | BufferSource): Promise<City> {
  const { instance } =
    source instanceof ArrayBuffer || ArrayBuffer.isView(source)
      ? await WebAssembly.instantiate(source)
      : await WebAssembly.instantiateStreaming(source);
  return open(instance.exports as unknown as Exports);
}
